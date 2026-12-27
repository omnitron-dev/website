---
sidebar_position: 9
id: "id/titan/di/devtools"
slug: "/id/docs/titan/di/devtools"
title: "Alat Pengembang (DevTools)"
description: "Inspeksi kontainer saat runtime — graf dependensi, performa, dan snapshot status."
locale: "id"
canonicalId: "titan/di/devtools"
canonicalSha256: "4eab4b0ec2a7a95f"
---

# Introspeksi Kontainer {#container-introspection}

> **Riwayat.** Debugger eksperimental `DevToolsServer` / `DevToolsPlugin` (dengan protokol wire-nya sendiri) pernah ada di `src/nexus/devtools.ts`. Debugger tersebut tidak memiliki pengguna dan telah **dihapus** (NX-5); `NEXUS_FEATURES.DEVTOOLS` bernilai `false`. Tidak ada subpath `@omnitron-dev/titan/nexus/devtools`. Yang tetap bertahan — dan yang didokumentasikan pada halaman ini — adalah ekspor graf dependensi beserta sistem lifecycle-observer, yang keduanya tersedia dari barrel utama `@omnitron-dev/titan/nexus`.

Anda tetap dapat mengintrospeksi kontainer yang sedang berjalan: provider mana yang terdaftar, apa bergantung pada apa, berapa lama resolusi berlangsung, dan seperti apa tampilan graf di dalam memori.

## Dua hal yang dapat Anda inspeksi {#two-things-you-can-inspect}

1. **Graf dependensi** — `Container.exportGraph()` mengembalikan graf provider/dependensi, yang dapat dirender sebagai DOT, Mermaid, atau JSON.
2. **Event siklus hidup** — sistem observer menampilkan waktu resolusi, memori, dan jejak audit.

## Graf dependensi — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

Kontainer mengekspos `exportGraph(options?)` secara langsung. Metode ini menelusuri registrasi kontainer dan mengembalikan `DependencyGraph` yang stabil (didefinisikan di `src/nexus/dependency-graph.ts`):

```typescript
import { exportToMermaid, exportToDot, exportToJson } from '@omnitron-dev/titan/nexus';

const graph = container.exportGraph();        // { includeParent?: boolean }

interface DependencyGraph {
  nodes: Array<{ id: string; label?: string; type?: string }>;
  edges: Array<{ from: string; to: string; type?: 'dependency' | 'parent' }>;
  roots?: string[];
  leaves?: string[];
}

console.log(exportToMermaid(graph));          // also: exportToDot, exportToJson
```

Ekspor yang sama mendukung `omnitron inspect <app> --graph`. Ketiga formatter (`exportToDot` / `exportToMermaid` / `exportToJson`) diekspor dari barrel nexus, sehingga Anda dapat merender graf dengan Graphviz, Mermaid, atau menyalurkan JSON-nya ke mana saja.

## Observer {#observers}

DevTools dibangun di atas sistem observasi siklus hidup Nexus. Tiga observer bawaan tersedia di `nexus/lifecycle.ts`:

| Observer | Tujuan |
| ----------------------- | ---------------------------------------------------- |
| `AuditObserver` | Mengaudit setiap event siklus hidup provider |
| `MemoryObserver` | Melacak pertumbuhan memori per provider |
| `PerformanceObserver` | Melacak waktu resolusi |

Pasang observer melalui `LifecycleManager`:

```typescript
import {
  LifecycleManager,
  AuditObserver,
  PerformanceObserver,
  type LifecycleEvent,
  type LifecycleEventData,
  type LifecycleObserver,
} from '@omnitron-dev/titan/nexus';

const manager = new LifecycleManager();
manager.addObserver(new AuditObserver());
manager.addObserver(new PerformanceObserver());

manager.on(LifecycleEvent.BeforeResolve, (data: LifecycleEventData) => {
  // …
});
```

Event resolusi tersebut meliputi `BeforeResolve` (`'resolve:before'`), `AfterResolve` (`'resolve:after'`), dan `ResolveFailed` (`'resolve:failed'`) — lihat peta `LifecycleEvent` selengkapnya di `src/nexus/lifecycle.ts` untuk event kontainer, instans, modul, cache, cakupan (scope), dan middleware.

## Panduan produksi {#production-guidance}

Aktifkan observer hanya ketika:

- Mendiagnosis masalah spesifik (boot lambat, dugaan kebocoran, resolusi misterius).
- Berjalan di lingkungan terkontrol dengan kapasitas ekstra.
- Untuk jangka waktu terbatas, lalu nonaktifkan.

Observer menambahkan pekerjaan per resolusi dan menyimpan data event, sehingga overhead-nya tidak nol. Proses produksi yang berjalan lama dengan observer verbose terpasang akan menumpuk memori secara perlahan — pasang untuk jendela waktu yang terbatas, lalu lepaskan.

## Anti-pola {#anti-patterns}

- **Membiarkan observer verbose tetap aktif di produksi secara bawaan.** Ini adalah alat diagnostik, bukan kebutuhan runtime.
- **Menggunakan data introspeksi untuk mendorong keputusan runtime.** Graf dan data observer ditujukan bagi *manusia yang mendiagnosis*, bukan untuk dibaca oleh kode. Jika aplikasi Anda perlu mengetahui graf DI-nya sendiri saat runtime, Anda kemungkinan telah menciptakan ulang konfigurasi dalam bentuk yang lebih buruk.

→ Kembali ke [Ringkasan DI](./overview.md).

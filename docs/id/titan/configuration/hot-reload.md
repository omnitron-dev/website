---
sidebar_position: 4
id: "id/titan/configuration/hot-reload"
slug: "/id/docs/titan/configuration/hot-reload"
title: "Hot Reload Konfigurasi"
description: "Mengubah konfigurasi tanpa memulai ulang — kapan digunakan, cara kerjanya, dan hal-hal yang perlu diwaspadai."
locale: "id"
canonicalId: "titan/configuration/hot-reload"
canonicalSha256: "58dcceec6939f495"
---

# Hot Reload Konfigurasi {#configuration-hot-reload}

`ConfigWatcherService` memantau perubahan pada sumber berkas. Saat terjadi perubahan, layanan ini memicu `ConfigService.reload()`, yang memuat ulang **semua** sumber, secara opsional memvalidasi ulang terhadap skema, dan memberi tahu subscriber yang terdaftar melalui `ConfigService.onChange()`.

Modelnya sengaja dibuat sederhana, dan ada baiknya Anda memahami bentuknya sebelum membangun di atasnya:

- Langganan menggunakan callback `onChange(listener)` — pemuatan ulang `ConfigService` memberi tahu `onChange()` dan **tidak** memancarkan `ApplicationEvent.ConfigChanged` di bus aplikasi (`ApplicationEvent.ConfigChanged` hanya dipancarkan oleh `app.configure()` / `app.setConfig()`).
- Watcher menggunakan `fs.watch` milik Node; **tidak ada** opsi polling maupun debounce.
- Perubahan berkas memuat ulang dan memvalidasi ulang **seluruh** konfigurasi serta memicu **satu** event — tidak ada diffing per kunci leaf.

Bagian selanjutnya dari halaman ini membahas masing-masing poin tersebut secara mendetail, disertai referensi kode sumber ke [`packages/titan/src/modules/config/`](https://github.com/omnitron-dev/omni/tree/v0.4.48/packages/titan/src/modules/config).

## Kapan hot reload menjadi alat yang tepat {#when-hot-reload-is-the-right-tool}

Fitur ini menghemat satu siklus restart. Berguna untuk:

- **Feature flag.** Mengaktifkan atau menonaktifkan fitur tanpa melakukan deploy ulang.
- **Ambang batas rate limit.** Memperketat atau melonggarkan batas saat terjadi insiden.
- **Level log.** Menaikkan ke `debug` untuk menyelidiki masalah pada sistem yang sedang berjalan.
- **TTL cache.** Menyesuaikan nilai tanpa membatalkan cache yang ada.

Fitur ini adalah alat yang **keliru** untuk:

- **Connection string database.** Connection pool yang sedang aktif tidak dapat ditukar tanpa memutus panggilan yang sedang berlangsung.
- **Identitas layanan.** Mengganti nama `users@1.0.0` di tengah jalan akan memutus setiap klien yang terhubung.
- **Perubahan skema.** Framework mengharapkan skema tetap stabil di antara proses boot dan shutdown.

Untuk kasus-kasus "alat yang keliru" tersebut, mulai ulang prosesnya.

## Mengaktifkan {#enabling}

Pemantauan berkas bersifat **opt-in**. Aktifkan dengan `watchForChanges`:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [...],
  watchForChanges: true,
})
```

Kosongkan opsi ini (atau atur ke `false`) untuk menonaktifkan pemantauan. Pada `onInit`, `ConfigService` hanya memasang watcher jika `watchForChanges` bernilai truthy dan layanan watcher tersedia; handler perubahan milik watcher itulah yang memanggil `reload()` (pemasangan watcher di `ConfigService.onInit`, dan penanganannya di `ConfigService.handleConfigChange`). Hanya sumber bertipe `file` yang dipantau — `ConfigWatcherService` memfilter daftar sumber untuk `type === 'file'` dan mengabaikan sisanya (`ConfigWatcherService.watch`).

## Berlangganan perubahan {#subscribing-to-changes}

Daftarkan listener dengan `ConfigService.onChange()`. Metode ini menambahkan listener ke sebuah `Set` internal dan mengembalikan fungsi berhenti berlangganan untuk menghapusnya (`ConfigService.onChange`) — panggil fungsi tersebut di `onDestroy` guna menghindari kebocoran memori. `ConfigService` tidak memancarkan `ApplicationEvent.ConfigChanged`, sehingga `onChange()` menjadi jalur langganan untuk pemuatan ulang berkas dan pembaruan `config.set()`.

```typescript
import { Inject } from '@omnitron-dev/titan';
import { CONFIG_SERVICE_TOKEN, type ConfigService } from '@omnitron-dev/titan/module/config';

@Service('cache@1.0.0')
class CacheService implements OnInit, OnDestroy {
  private unsubscribe?: () => void;

  // ConfigModule registers ConfigService under CONFIG_SERVICE_TOKEN (not by class token)
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

  async onInit() {
    this.applyTtl(this.config.get<number>('cache.ttlMs'));

    this.unsubscribe = this.config.onChange((event) => {
      // A file reload emits a single whole-config event
      // (event.path === ''); re-read the key you care about.
      this.applyTtl(this.config.get<number>('cache.ttlMs'));
    });
  }

  async onDestroy() {
    this.unsubscribe?.();
  }

  private applyTtl(ms: number) {
    this.cache.setDefaultTtl(ms);
  }
}
```

Listener menerima sebuah `IConfigChangeEvent`:

```typescript
interface IConfigChangeEvent {
  path:      string;   // dotted path; '' for a whole-config reload
  oldValue:  any;
  newValue:  any;
  source:    string;   // e.g. 'reload' or 'runtime'
  timestamp: Date;     // a Date, not epoch ms
}
```

## Apa yang dipancarkan {#what-gets-emitted}

Perubahan berkas memicu `reload()` penuh, yang memicu **satu** event dengan `path: ''`, `source: 'reload'`, serta `oldValue` / `newValue` yang berisi seluruh objek konfigurasi sebelumnya / yang baru — metode ini **tidak** melakukan diff dan memancarkan event per kunci leaf (di `ConfigService.reload`). Jalur pemancaran lainnya adalah pemanggilan terprogram `config.set(path, value)`: ia memicu event terarah untuk `path` tersebut dengan `source: 'runtime'`, yang membawa nilai lama dan baru pada path tersebut (`ConfigService.set`).

Oleh karena itu, di dalam handler `onChange`, lakukan percabangan berdasarkan `event.source` (atau pada `event.path === ''`) dan baca ulang kunci spesifik yang Anda perlukan dari `ConfigService`, alih-alih mengandalkan payload per kunci dari pemuatan ulang berkas.

## Validasi saat muat ulang {#validation-on-reload}

`reload()` hanya memvalidasi ulang jika `validateOnStartup` diaktifkan dan skema tersedia (`validateOnStartup` di `ConfigService`). Dalam kasus tersebut, pemuatan ulang yang gagal validasi akan **ditolak** — `reload()` memulihkan konfigurasi sebelumnya dan melempar error, sehingga aplikasi yang berjalan tetap mempertahankan nilai valid terakhir yang diketahui (cabang validasi di `ConfigService.reload`). Pemuatan ulang dipicu dari handler perubahan watcher (`handleConfigChange`), yang melakukan `await` pada `reload()` di dalam blok `try/catch` dan mencatat kegagalan ke log alih-alih meneruskannya (`ConfigService.handleConfigChange`).

Artinya, salah ketik pada berkas konfigurasi tidak akan membuat aplikasi yang sedang berjalan mengalami crash. Anda melihat error di log, memperbaiki berkasnya, dan perubahan berikutnya akan diterapkan.

> Catatan: jika `validateOnStartup` **tidak** diaktifkan, pemuatan ulang akan langsung mengganti konfigurasi baru tanpa syarat. Aktifkan `validateOnStartup` jika Anda ingin pemuatan ulang yang bermasalah ditolak.

## Atomisitas {#atomicity}

`reload()` memuat ulang dan menggabungkan *seluruh konfigurasi*, menjalankan validasi, lalu menukar hasilnya secara atomik. Tidak ada kondisi antara di mana setengah kunci sudah diperbarui dan setengahnya lagi belum. Satu event `onChange` untuk seluruh konfigurasi dipicu setelah penukaran selesai.

## Mekanisme pemantauan {#watch-mechanism}

Watcher me-resolve path setiap sumber berkas dan membuka `fs.watch` Node pada path tersebut, sambil melakukan deduplikasi terhadap path yang sudah dipantau (`ConfigWatcherService.watch`). Watcher bereaksi terhadap event `fs.watch` dengan `eventType` bernilai `'change'`, lalu memanggil kembali `ConfigService` untuk memuat ulang. Tidak ada opsi interval polling atau debounce — event perubahan langsung memicu pemuatan ulang, sehingga penulisan beruntun yang cepat dapat memicu beberapa kali pemuatan ulang. `unwatch()` menutup setiap `FSWatcher` dan mengosongkan himpunan path yang dilacak (`ConfigWatcherService.unwatch`); `ConfigService` memanggilnya baik pada `onStop` maupun `onDestroy`. Pada sistem berkas tempat `fs.watch` tidak andal (seperti beberapa mount NFS), sebaiknya gunakan deployment restart-on-change atau sumber `remote`.

## Pertimbangan multi-pod {#multi-pod-considerations}

Hot reload mengubah konfigurasi **hanya pada pod tempat berkas dimodifikasi**. Untuk deployment multi-pod:

- Gunakan alat konfigurasi yang mendorong perubahan ke semua pod (misalnya K8s ConfigMap + restart pod), atau pasangkan sumber `remote` dengan pemanggilan `config.reload()` eksplisit yang dijadwalkan atau dipicu webhook.
- Atau mulai ulang pod saat konfigurasi berubah — Anda kehilangan manfaat hot-reload tetapi mendapatkan konsistensi antar-pod.

Perhatikan bahwa sumber bertipe `remote` mengambil data satu kali per `load()` / `reload()` (tipe ini **tidak** melakukan polling secara otomatis, dan `ConfigWatcherService` mengabaikan sumber selain `file`).

## Anti-pola {#anti-patterns}

- **Memperlakukan callback `onChange` seolah-olah transaksional.** Jika handler Anda gagal di tengah proses, status sistem menjadi tidak konsisten. Buat handler bersifat idempoten.
- **Memulai ulang pool pada setiap event reload.** Pemuatan ulang berkas memicu event seluruh konfigurasi meskipun kunci yang Anda perlukan tidak berubah. Bandingkan nilai yang Anda baca dengan nilai saat ini sebelum bertindak.
- **Singleton yang dapat diubah (mutable) membaca konfigurasi di hot path.** Baca sekali pada `onInit` dan perbarui di dalam `onChange`. Membaca pada setiap pemanggilan akan terus-menerus menanggung biaya pencarian (lookup).
- **Lupa berhenti berlangganan.** `onChange` mengembalikan fungsi disposer; panggil fungsi tersebut di `onDestroy`.

→ Kembali ke [Ikhtisar Konfigurasi](./overview.md).

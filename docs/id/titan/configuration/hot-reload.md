---
sidebar_position: 4
id: "id/titan/configuration/hot-reload"
slug: "/id/docs/titan/configuration/hot-reload"
title: "Hot Reload Konfigurasi"
description: "Ubah konfigurasi tanpa restart — kapan digunakan, cara kerjanya, dan hal-hal yang perlu diwaspadai."
locale: "id"
canonicalId: "titan/configuration/hot-reload"
canonicalSha256: "af876682b7228e66"
---

# Hot Reload Konfigurasi {#configuration-hot-reload}

`ConfigWatcherService` memantau sumber file untuk mendeteksi perubahan. Saat terjadi perubahan, layanan ini memicu `ConfigService.reload()`, yang memuat ulang **seluruh** sumber, memvalidasi ulang terhadap skema secara opsional, dan memberi tahu pelanggan yang terdaftar melalui `ConfigService.onChange()`.

Model ini sengaja dibuat sederhana, dan ada baiknya memahami bentuknya sebelum Anda membangun di atasnya:

- Langganan menggunakan callback `onChange(listener)` — **tidak ada** event `config:changed` pada bus aplikasi.
- Watcher menggunakan `fs.watch` milik Node; **tidak ada** opsi polling maupun debounce.
- Perubahan file memuat ulang dan memvalidasi ulang **seluruh** konfigurasi serta memicu **satu** event — tidak ada diffing per kunci daun.

Bagian selanjutnya pada halaman ini membahas masing-masing hal tersebut secara mendetail, dengan referensi sumber ke
[`packages/titan/src/modules/config/`](https://github.com/omnitron-dev/omni/tree/v0.4.41/packages/titan/src/modules/config).

## Kapan hot reload adalah alat yang tepat {#when-hot-reload-is-the-right-tool}

Ini menghemat siklus restart. Berguna untuk:

- **Feature flag.** Mengaktifkan atau menonaktifkan fitur tanpa melakukan deploy ulang.
- **Ambang batas rate limit.** Memperketat atau melonggarkan saat terjadi insiden.
- **Level log.** Menaikkan ke `debug` untuk menginvestigasi masalah di lingkungan live.
- **TTL cache.** Menyesuaikan tanpa melakukan invalidasi.

Ini adalah alat yang **salah** untuk:

- **String koneksi database.** Connection pool yang aktif tidak dapat ditukar tanpa memutus panggilan yang sedang berjalan.
- **Identitas layanan.** Mengganti nama `users@1.0.0` di tengah jalan akan merusak setiap klien yang terhubung.
- **Perubahan skema.** Framework mengharapkan skema tetap stabil antara boot hingga shutdown.

Untuk kasus "alat yang salah", lakukan restart pada prosesnya.

## Mengaktifkan {#enabling}

Pemantauan file bersifat **opt-in**. Aktifkan dengan `watchForChanges`:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [...],
  watchForChanges: true,
})
```

Abaikan (atau atur ke `false`) untuk menonaktifkan pemantauan. Pada `onInit`,
`ConfigService` hanya memasang watcher ketika `watchForChanges` bernilai truthy dan layanan watcher tersedia; handler perubahan milik watcher itulah yang memanggil `reload()` (penghubungan watcher di `ConfigService.initialize`, dan `ConfigService.handleConfigChange`). Hanya sumber `file` yang dipantau — `ConfigWatcherService` memfilter daftar sumber untuk `type === 'file'` dan mengabaikan sisanya (`ConfigWatcherService.watch`).

## Berlangganan perubahan {#subscribing-to-changes}

Daftarkan listener dengan `ConfigService.onChange()`. Metode ini menambahkan listener ke sebuah `Set` internal dan mengembalikan fungsi berhenti berlangganan yang menghapusnya (`ConfigService.onChange`) — panggil fungsi tersebut di `onDestroy` untuk menghindari kebocoran memori. **Tidak ada** event `config:changed` pada bus aplikasi; callback merupakan satu-satunya jalur berlangganan.

```typescript
@Service('cache@1.0.0')
class CacheService implements OnInit, OnDestroy {
  private unsubscribe?: () => void;

  constructor(private readonly config: ConfigService) {}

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

Perubahan file memicu `reload()` penuh, yang memancarkan **satu** event dengan `path: ''`, `source: 'reload'`, dan `oldValue` / `newValue` yang berisi seluruh objek konfigurasi sebelumnya / yang baru — ini **tidak** melakukan diff dan memancarkan event per kunci daun (di `ConfigService.reload`). Jalur pemancaran lainnya adalah `config.set(path, value)` secara terprogram: metode ini memancarkan event yang ditargetkan untuk `path` tersebut dengan `source: 'runtime'`, yang membawa nilai lama dan baru pada path tersebut (`ConfigService.set`).

Jadi di dalam handler `onChange`, lakukan percabangan pada `event.source` (atau pada `event.path === ''`) dan baca ulang kunci spesifik yang Anda perlukan dari `ConfigService` daripada mengandalkan payload per kunci dari pemuatan ulang file.

## Validasi saat reload {#validation-on-reload}

`reload()` hanya memvalidasi ulang ketika `validateOnStartup` diatur dan skema tersedia (`validateOnStartup` di `ConfigService`). Dalam kasus tersebut, reload yang gagal validasi akan **ditolak** — `reload()` memulihkan konfigurasi sebelumnya dan melempar error, sehingga aplikasi yang berjalan tetap mempertahankan nilai valid terakhirnya (cabang validasi dari `ConfigService.reload`). Reload dipicu dari handler perubahan watcher (`handleConfigChange`), yang melakukan `await` pada `reload()` di dalam blok `try/catch` dan mencatat kegagalan tersebut alih-alih meneruskannya (`ConfigService.handleConfigChange`).

Ini berarti salah ketik pada file konfigurasi tidak akan membuat aplikasi yang berjalan mengalami crash. Anda akan melihat error di log, memperbaiki file, dan perubahan berikutnya akan diterapkan.

> Catatan: jika `validateOnStartup` **tidak** diaktifkan, reload akan menukar konfigurasi baru tanpa syarat. Aktifkan `validateOnStartup` jika Anda ingin reload yang bermasalah ditolak.

## Atomisitas {#atomicity}

`reload()` memuat ulang dan menggabungkan *seluruh konfigurasi*, menjalankan validasi, lalu menukar hasilnya secara atomik. Tidak ada kondisi perantara di mana separuh kunci diperbarui dan separuh lainnya tidak. Satu event `onChange` untuk seluruh konfigurasi dipancarkan setelah penukaran.

## Mekanisme pemantauan {#watch-mechanism}

Watcher me-resolve path dari setiap sumber file dan membuka `fs.watch` Node pada path tersebut, sambil melakukan deduplikasi terhadap path yang sudah dipantau (`ConfigWatcherService.watch`). Watcher bereaksi terhadap event `fs.watch` dengan `eventType` bernilai `'change'`, lalu memanggil kembali `ConfigService` untuk memuat ulang. Tidak ada opsi interval polling atau debounce — event perubahan langsung memicu reload, sehingga rentetan penulisan yang cepat dapat memicu beberapa kali reload. `unwatch()` menutup setiap `FSWatcher` dan mengosongkan set yang dilacak (`ConfigWatcherService.unwatch`); `ConfigService` memanggilnya baik pada `onStop` maupun `onDestroy`. Pada sistem file di mana `fs.watch` tidak dapat diandalkan (beberapa mount NFS), lebih baik gunakan deployment restart-on-change atau sumber `remote`.

## Pertimbangan multi-pod {#multi-pod-considerations}

Hot reload mengubah konfigurasi **hanya pada pod tempat file dimodifikasi**. Untuk deployment multi-pod:

- Gunakan alat konfigurasi yang mendorong perubahan ke semua pod (misalnya ConfigMap K8s + restart pod, atau sumber remote yang melakukan polling).
- Atau lakukan restart pod saat konfigurasi berubah — kehilangan manfaat hot-reload, tetapi mendapatkan konsistensi antar-pod.

Tipe sumber `remote` (eksperimental) dirancang untuk skenario dorong-ke-semua-pod; tipe ini melakukan polling ke server pusat.

## Anti-pattern {#anti-patterns}

- **Memperlakukan callback `onChange` sebagai transaksional.** Jika handler Anda gagal di tengah jalan, Anda memiliki state yang tidak konsisten. Buat handler menjadi idempoten.
- **Melakukan restart pool pada setiap event reload.** Reload file memancarkan event seluruh konfigurasi meskipun kunci yang Anda perhatikan tidak berubah. Bandingkan nilai yang Anda baca dengan nilai saat ini sebelum bertindak.
- **Singleton mutable yang membaca konfigurasi di jalur panas.** Baca sekali saat `onInit` dan perbarui di dalam `onChange`. Membaca pada setiap panggilan akan membebani biaya pencarian selamanya.
- **Lupa berhenti berlangganan.** `onChange` mengembalikan disposer; panggil di `onDestroy`.

→ Kembali ke [Ikhtisar Konfigurasi](./overview.md).

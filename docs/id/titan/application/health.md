---
sidebar_position: 4
id: "id/titan/application/health"
slug: "/id/docs/titan/application/health"
title: "Kesehatan"
description: "Liveness, readiness, dan agregasi berbasis indikator."
locale: "id"
canonicalId: "titan/application/health"
canonicalSha256: "9c70ad52ba92683a"
---

# Kesehatan {#health}

Aplikasi Titan melaporkan tiga sinyal independen:

| Sinyal       | Pertanyaan yang dijawab                                      | Arti kegagalan                             |
| ------------ | ------------------------------------------------------------ | ------------------------------------------ |
| **Liveness** | Apakah proses masih hidup dan responsif?                     | Mulai ulang proses                         |
| **Readiness**| Apakah load balancer boleh mengirim lalu lintas sekarang?    | Keluarkan dari rotasi, biarkan tetap jalan |
| **Healthy**  | Apakah setiap dependensi yang diandalkan berfungsi saat ini? | Investigasi; layanan mungkin terdegradasi  |

Kernel mengekspos agregasi secara langsung: `app.health()`
mengembalikan `IHealthStatus` yang menggabungkan kesehatan setiap modul terdaftar,
dan `app.checkHealth(moduleName)` mengembalikan status satu modul. Registrasi
indikator yang lebih kaya dan probe HTTP tersedia dari modul ekosistem
[`titan-health`](../modules/health).

## Membaca status kesehatan dari dalam aplikasi {#reading-health-from-inside-the-app}

`titan-health` menyertakan `HealthService` dan mendaftarkan indikator ke
aplikasi. Lakukan injeksi di tempat Anda perlu membaca kesehatan agregat:

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { HEALTH_SERVICE_TOKEN, type HealthService }
  from '@omnitron-dev/titan-health';

@Service({ name: 'Admin' })
class AdminService {
  constructor(@Inject(HEALTH_SERVICE_TOKEN) private readonly health: HealthService) {}

  @Public()
  async status() {
    return this.health.check();
  }
}
```

Bentuk persis dari nilai kembalian dan nama token berada di dalam
paket `titan-health` — lihat kode sumbernya untuk API kanonik.

## Indikator {#indicators}

Sebuah *indikator* menjawab pertanyaan "apakah dependensi ini sehat?". Agregator
mengumpulkan indikator dari sumber yang terdaftar dan menggabungkannya dengan
aturan status terburuk menang (*worst-status-wins*):

| Komposisi                         | Hasil       |
| --------------------------------- | ----------- |
| Semua `healthy`                   | `healthy`   |
| Ada `degraded`, tanpa `unhealthy` | `degraded`  |
| Ada `unhealthy`                   | `unhealthy` |

`degraded` melaporkan peringatan; `unhealthy` melaporkan pemeriksaan yang gagal. Readiness
menentukan apakah aplikasi dapat melayani beban kerja tertentu. Kegagalan
operasional tidak boleh berubah menjadi peringatan hanya karena pemeriksaan lain lulus, dan peringatan
harus tetap terlihat saat readiness mengizinkan lalu lintas.

## Menambahkan indikator {#adding-an-indicator}

Antarmuka indikator dan helper registrasi berada di
`titan-health`. Biasanya:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import type { IHealthIndicator } from '@omnitron-dev/titan-health';

@Injectable()
export class StripeHealth implements IHealthIndicator {
  // Required. `registerIndicator` throws BadRequest without it —
  // it is also the key the indicator is reported under.
  readonly name = 'stripe';

  constructor(private readonly stripe: Stripe) {}

  async check() {
    try {
      await this.stripe.balance.retrieve();
      return { status: 'healthy' as const };
    } catch (e) {
      return {
        status:  'degraded' as const,
        details: { error: String(e) },
      };
    }
  }
}
```

Lalu daftarkan indikator tersebut. Ada dua cara, dan keduanya tidak ekuivalen:

```typescript
// 1. Module options — the module does `new IndicatorClass()` itself.
HealthModule.forRoot({ indicators: [ClockSkewHealth] });

// 2. Through DI, for an indicator that HAS dependencies.
@Inject(HEALTH_SERVICE_TOKEN) private readonly health: IHealthService;
// …then, once your own dependencies are resolved:
this.health.registerIndicator(this.stripeHealth);
```

Array `indicators` melakukan konstruksi **tanpa argumen**
(`new IndicatorClass()`), sehingga `StripeHealth` yang didaftarkan dengan cara tersebut akan
mendapatkan `stripe === undefined` dan gagal pada pemeriksaan pertamanya alih-alih saat
registrasi. Gunakan cara tersebut untuk indikator yang tidak memerlukan apa pun; resolve
indikator lainnya dari DI dan serahkan instansinya.

## Liveness vs readiness {#liveness-vs-readiness}

Kernel memisahkan keduanya secara sengaja. Dua skenario membuat
perbedaan ini penting:

- **Startup lambat** — aplikasi Anda hidup (liveness ✓) tetapi masih memanaskan
  cache dan terhubung ke dependensi (readiness ✗).
  Orkestrator harus menjaga proses tetap berjalan tetapi belum mengirim
  lalu lintas.
- **Kegagalan dependensi sementara** — aplikasi Anda hidup (liveness ✓)
  dan dapat melayani respons dari cache (readiness ✓), tetapi Stripe sedang bermasalah
  (healthy ✗). Orkestrator harus tetap mengalirkan lalu lintas;
  sistem pemantauan harus memicu peringatan.

Jika Anda menggabungkan keduanya menjadi satu sinyal tunggal, orkestrator akan
memulai ulang aplikasi Anda (hal yang baik → menjadi hal yang buruk) ketika suatu dependensi mengalami gangguan sesaat.

## Asal data selama pengembangan {#data-origin-during-development}

Eksekusi dari working tree dan rilis imutabel yang terpasang memberikan bukti
asal yang berbeda. Proses yang berjalan atau probe kesehatan yang berhasil tidak membuktikan
bahwa data berasal dari artefak terverifikasi. Laporkan asal secara terpisah dari ketersediaan
basis data, transport, dan worker.

Buat kebijakan readiness aplikasi secara eksplisit. Beban kerja yang memerlukan
produser terverifikasi harus menolak bukti asal yang hilang secara bawaan. Stack
pengembangan lokal dapat secara eksplisit mengizinkan readiness operasional sambil tetap mempertahankan
peringatan asal. Pilihan tersebut tidak boleh mengubah asal data yang tersimpan, melabeli ulang
rekaman lama, atau menerima observasi yang tidak terverifikasi ke konsumen yang memerlukan data terverifikasi.
Jangan menyimpulkan pengecualian ini hanya dari nama proyek atau variabel lingkungan yang
hilang.

Pertahankan tingkat keparahan pemeriksaan di setiap adaptor: peringatan tetap menjadi peringatan pada
kesehatan proses, CLI, dan Console; setiap dependensi yang benar-benar gagal tetap menjadi kegagalan.
Dokumentasikan apa yang dapat digunakan operator sekarang, bukti apa yang hilang, dan apa yang akan
menghilangkan peringatan tersebut. Uji kedua kebijakan melalui pemuat konfigurasi yang sebenarnya
dan adaptor kesehatan proses bersama.

## Rute probe {#probe-routes}

`@omnitron-dev/titan-health` **tidak** memasang rute HTTP `/healthz` atau `/readyz`
sendiri — paket ini mengekspos layanan RPC Netron `Health@1.0.0` (`live()`,
`ready()`, `check()`, dll.). Transport HTTP Netron secara terpisah mengekspos
endpoint bawaan `GET /health`. Untuk mengekspos probe HTTP Kubernetes di `/healthz`
dan `/readyz`, pasang rute HTTP milik host yang mendelegasikan ke `HealthService`
(`healthService.live()` dan `healthService.ready()`) lalu petakan statusnya ke HTTP
`200` / `503`.

Untuk Kubernetes (contoh setelah host Anda mengekspos rute tersebut):

```yaml
livenessProbe:
  httpGet: { path: /healthz, port: 3000 }
  initialDelaySeconds: 5
  periodSeconds: 10

readinessProbe:
  httpGet: { path: /readyz, port: 3000 }
  initialDelaySeconds: 0
  periodSeconds: 3
```

## Shutdown terprogram saat unhealthy {#programmatic-shutdown-on-unhealthy}

```typescript
const status = await app.health();   // aggregate IHealthStatus
if (status.status === 'unhealthy' && status.modules?.['database']?.status === 'unhealthy') {
  void app.stop();   // graceful stop; supervisor restarts the process
}
```

`app.health()` mengembalikan agregat `IHealthStatus`
(`{ status, message?, modules?, details? }`); `app.checkHealth(name)`
mengembalikan status untuk satu modul. Perhatikan bahwa `HealthCheck`
(`'health:check'`) adalah event cadangan yang tidak dipancarkan kernel secara
otomatis — jalankan pemeriksaan kesehatan dengan memanggil `app.health()` (misalnya dari
probe readiness atau interval), bukan dengan berlangganan event tersebut. Pola ini
jarang digunakan — biasanya Anda ingin probe readiness menanganinya secara
transparan — tetapi tersedia saat Anda membutuhkannya.

## Anti-pola {#anti-patterns}

- **Pekerjaan berat di dalam indikator.** Indikator sering dipanggil
  (setiap beberapa detik untuk probe readiness). Indikator harus berupa ping
  ringan, bukan uji integrasi penuh.
- **Memperlakukan setiap dependensi sebagai kritis.** Sebagian besar dependensi
  seharusnya mengalami degradasi, bukan gagal total. Cache yang bermasalah tidak berarti Anda
  tidak dapat melayani permintaan; itu berarti Anda melayaninya lebih lambat.
- **Mengabaikan liveness.** Proses yang mengalami deadlock tetapi tetap
  merespons liveness tidak akan dimulai ulang. Liveness harus
  menguji jalur permintaan secukupnya untuk mendeteksi event loop yang
  macet.

---
sidebar_position: 4
id: "id/titan/application/health"
slug: "/id/docs/titan/application/health"
title: "Kesehatan"
description: "Liveness, readiness, dan agregasi berbasis indikator."
locale: "id"
canonicalId: "titan/application/health"
canonicalSha256: "c5d16fd9d6df0f12"
---

# Kesehatan {#health}

Aplikasi Titan melaporkan tiga sinyal independen:

| Sinyal        | Pertanyaan yang dijawab                                         | Arti kegagalan                                     |
| ------------- | --------------------------------------------------------------- | -------------------------------------------------- |
| **Liveness**  | Apakah proses masih hidup dan responsif?                        | Mulai ulang saya                                   |
| **Readiness** | Haruskah load balancer mengirim trafik ke saya sekarang?        | Keluarkan saya dari rotasi, biarkan tetap berjalan |
| **Healthy**   | Apakah setiap dependensi yang saya andalkan sedang berfungsi?   | Selidiki; kemungkinan layanan mengalami degradasi  |

Kernel mengekspos agregasi ringkasan secara langsung: `app.health()`
mengembalikan `IHealthStatus` yang menggabungkan kesehatan setiap modul
yang terdaftar, dan `app.checkHealth(moduleName)` mengembalikan status
satu modul. Registrasi indikator yang lebih lengkap dan probe HTTP berasal
dari modul ekosistem [`titan-health`](../modules/health).

## Membaca kesehatan dari dalam aplikasi {#reading-health-from-inside-the-app}

`titan-health` menyediakan `HealthService` dan mendaftarkan indikator ke
aplikasi. Lakukan injeksi layanan ini di tempat Anda perlu membaca kesehatan agregat:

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

Sebuah *indikator* menjawab "apakah dependensi ini sehat?". Agregator
mengumpulkan indikator dari sumber yang terdaftar dan menggabungkannya dengan
aturan status terburuk yang menang (*worst-status-wins*):

| Komposisi                             | Hasil       |
| ------------------------------------- | ----------- |
| Semua `healthy`                       | `healthy`   |
| Ada `degraded`, tidak ada `unhealthy` | `degraded`  |
| Ada `unhealthy`                       | `unhealthy` |

`degraded` melaporkan peringatan (*warning*); `unhealthy` melaporkan pemeriksaan yang gagal. Readiness
menentukan apakah aplikasi dapat melayani beban kerja (*workload*) tertentu. Kegagalan
operasional tidak boleh berubah menjadi peringatan hanya karena pemeriksaan lain lolos, dan peringatan
harus tetap terlihat saat readiness mengizinkan trafik.

## Menambahkan indikator {#adding-an-indicator}

Antarmuka indikator dan helper registrasi berada di
`titan-health`. Umumnya:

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

Lalu daftarkan indikator tersebut. Ada dua jalur, dan keduanya tidak ekuivalen:

```typescript
// 1. Module options — the module does `new IndicatorClass()` itself.
HealthModule.forRoot({ indicators: [ClockSkewHealth] });

// 2. Through DI, for an indicator that HAS dependencies.
@Inject(HEALTH_SERVICE_TOKEN) private readonly health: IHealthService;
// …then, once your own dependencies are resolved:
this.health.registerIndicator(this.stripeHealth);
```

Array `indicators` melakukan konstruksi **tanpa argumen**
(`new IndicatorClass()`), sehingga `StripeHealth` yang didaftarkan dengan cara itu akan
mendapatkan `stripe === undefined` dan gagal pada pemeriksaan pertamanya alih-alih saat
registrasi. Gunakan cara ini untuk indikator yang tidak membutuhkan apa pun; *resolve* indikator
lainnya dari DI dan serahkan instansinya.

## Liveness vs readiness {#liveness-vs-readiness}

Kernel memisahkan keduanya secara sengaja. Dua skenario membuat
perbedaan ini menjadi penting:

- **Startup lambat** — aplikasi Anda hidup (liveness ✓) tetapi masih melakukan pemanasan
  cache dan menghubungkan ke dependensi (readiness ✗).
  Orchestrator harus membiarkan proses tetap berjalan tetapi belum mengirimkan
  trafik.
- **Kegagalan dependensi sementara** — aplikasi Anda hidup (liveness ✓)
  dan masih bisa menyajikan respons dari cache (readiness ✓), tetapi Stripe sedang mati
  (healthy ✗). Orchestrator harus tetap mengalirkan trafik; sistem
  pemantauan harus memicu peringatan (*alert*).

Jika Anda menggabungkan keduanya menjadi satu sinyal tunggal, orchestrator akan
memulai ulang (*restart*) aplikasi Anda (hal baik → hal buruk) ketika sebuah dependensi mengalami gangguan sesaat.

## Asal data selama pengembangan {#data-origin-during-development}

Eksekusi *working-tree* dan rilis *immutable* yang terpasang memberikan bukti
asal (*origin*) yang berbeda. Proses yang berjalan atau probe kesehatan yang berhasil tidak membuktikan
bahwa data berasal dari artefak yang terverifikasi. Laporkan asal secara terpisah dari ketersediaan
database, transport, dan worker.

Buat kebijakan readiness aplikasi secara eksplisit. Beban kerja yang membutuhkan
produsen terverifikasi harus menolak bukti asal yang hilang secara bawaan. *Stack* pengembangan
lokal dapat secara eksplisit mengizinkan readiness operasional sambil tetap mempertahankan
peringatan asal. Pilihan tersebut tidak boleh mengubah *provenance* yang tersimpan, melabeli ulang
rekaman lama, atau menerima observasi yang tidak terverifikasi untuk konsumen yang membutuhkan data terverifikasi.
Jangan menyimpulkan pengecualian ini hanya dari nama proyek atau variabel lingkungan
yang hilang.

Pertahankan tingkat keparahan pemeriksaan di setiap adaptor: peringatan tetap menjadi peringatan di
kesehatan proses, CLI, dan Console; dependensi yang benar-benar gagal tetap menjadi kegagalan.
Dokumentasikan apa yang dapat digunakan operator sekarang, bukti apa yang hilang, dan apa yang akan
menghilangkan peringatan tersebut. Uji kedua kebijakan melalui pemuat konfigurasi yang sebenarnya
dan adaptor kesehatan proses bersama.

## Rute probe {#probe-routes}

Saat `titan-health` dimuat dengan dukungan probe HTTP-nya, ia
mengekspos rute yang memetakan ketiga sinyal tersebut (umumnya `/healthz`,
`/readyz`, ditambah varian JSON mendetail). Nama path dan
kode status yang persis dikonfigurasi per proyek — lihat `titan-health`.

Untuk Kubernetes (contoh):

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

## Penghentian terprogram saat unhealthy {#programmatic-shutdown-on-unhealthy}

```typescript
const status = await app.health();   // aggregate IHealthStatus
if (status.status === 'unhealthy' && status.modules?.['database']?.status === 'unhealthy') {
  void app.stop();   // graceful stop; supervisor restarts the process
}
```

`app.health()` mengembalikan `IHealthStatus` agregat
(`{ status, message?, modules?, details? }`); `app.checkHealth(name)`
mengembalikan status untuk satu modul. Perhatikan bahwa `HealthCheck`
(`'health:check'`) adalah event terpesan yang tidak dipancarkan oleh kernel secara
otomatis — jalankan pemeriksaan kesehatan dengan memanggil `app.health()` (misalnya dari
probe readiness atau suatu interval), bukan dengan berlangganan (*subscribe*) ke event tersebut. Pola ini
jarang digunakan — biasanya Anda ingin probe readiness menanganinya secara
transparan — tetapi pola ini tersedia saat Anda membutuhkannya.

## Anti-pola {#anti-patterns}

- **Pekerjaan berat di dalam indikator.** Indikator sering dipanggil
  (setiap beberapa detik untuk probe readiness). Indikator harus berupa
  *ping* yang murah, bukan uji integrasi penuh.
- **Memperlakukan setiap dependensi sebagai kritis.** Sebagian besar dependensi
  seharusnya mengalami degradasi (*degrade*), bukan gagal. Cache yang mati tidak berarti Anda
  tidak bisa melayani permintaan; itu hanya berarti Anda melayaninya lebih lambat.
- **Mengabaikan liveness.** Proses yang mengalami *deadlock* tetapi tetap
  merespons liveness tidak akan dimulai ulang. Liveness harus
  menguji cukup banyak jalur permintaan untuk mendeteksi *event loop* yang macet.

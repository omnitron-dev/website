---
sidebar_position: 5
id: "id/titan/recipes/notifications-pipeline"
slug: "/id/docs/titan/recipes/notifications-pipeline"
title: "Pipeline notifikasi"
description: "Membedakan pengiriman saluran lokal, worker event notifikasi, dan outbox email yang persisten."
locale: "id"
canonicalId: "titan/recipes/notifications-pipeline"
canonicalSha256: "2b04b38af95a3724"
---

# Pipeline notifikasi {#notifications-pipeline}

Paket ini menyediakan beberapa jalur notifikasi dengan kontrak yang berbeda. Pilih salah satu secara eksplisit: `NotificationsService.send` dapat mengirim langsung di pemanggil, event worker menyimpan dan memberi sinyal pada catatan aplikasi, dan `titan-mailer` menyediakan worker outbox SMTP persisten yang terpisah. Ketiganya bukanlah tahap yang dapat saling dipertukarkan dari sebuah pipeline yang dirakit secara otomatis.

## Struktur {#shape}

| Jalur | Input | Pekerjaan yang dilakukan |
| --- | --- | --- |
| `NotificationsService.send` | Penerima `{ id }`, payload `{ type, title, message }`, opsi pengiriman | Pemeriksaan rate/preferensi/router opsional, publikasi transport, dan pemanggilan saluran lokal |
| `NotificationPublisher` / event worker | `NotificationEvent` dengan penargetan, `category`, `body`, `sourceApp` | Publikasi stream; worker eksplisit me-resolve pengguna, menyimpan, dan memberi sinyal |
| Worker outbox email | ID pengiriman persisten yang buram (opaque) | Mengklaim catatan SQL, mengirim melalui MailerService, mencatat hasil, dan mencoba ulang |

Template memerlukan pemanggilan `TemplateEngine.render` secara eksplisit. Event worker tidak menginstal penyedia SMTP, SMS, atau push.

## Arsitektur {#architecture}

```mermaid
flowchart LR
  Request[Request handler] --> Send[NotificationsService.send]
  Send --> Channel[Local channel delivery]
  Send --> Bus[Transport publication]
  Business[Business transaction] --> Outbox[(Mail outbox)]
  Outbox -- opaque IDs / reconciliation --> MailWorker[MailDeliveryWorker]
  MailWorker --> SMTP[MailerService / SMTP]
  MailWorker -- committed result --> Outbox
```

Jalur outbox SMTP memisahkan pengiriman dari permintaan dan menjaga atomisitas status bisnis. Penerimaan SMTP dan commit SQL tetap tidak dapat membentuk satu transaksi terdistribusi; jaminan pengiriman yang terdokumentasi adalah minimal satu kali (*at-least-once*) saat pemulihan.

## `AppModule` — produsen (pod API) {#appmodule--producer-api-pod}

Modul untuk pengiriman langsung di dalam aplikasi:

```typescript
import { Module } from '@omnitron-dev/titan';
import { NotificationsModule } from '@omnitron-dev/titan-notifications';

@Module({
  imports: [NotificationsModule.forRoot({
    redis: process.env.REDIS_URL,
    enableInApp: true,
    enableWebhook: false,
    rateLimiterConfig: {
      defaultLimits: { perMinute: 10, perHour: 100 },
    },
    preferenceStoreConfig: {
      defaultPreferences: { channels: { inApp: { enabled: true } } },
    },
  })],
})
export class AppModule {}
```

Gunakan ID saluran terdaftar yang persis sama, yaitu `inApp`. `defaultChannels` dideklarasikan di dalam opsi tetapi tidak dikonsumsi oleh `send`; teruskan saluran pada pemanggilan atau sediakan router. Jika konsumen transport diperlukan, daftarkan secara eksplisit dan verifikasi pengakuan (*acknowledgement*) publikasi.

## Sisi produsen — mengirim notifikasi {#producer-side--emitting-a-notification}

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { NOTIFICATIONS_SERVICE, type NotificationsService }
  from '@omnitron-dev/titan-notifications';

@Service({ name: 'welcome-notifications' })
class WelcomeNotifications {
  constructor(@Inject(NOTIFICATIONS_SERVICE) private readonly notify: NotificationsService) {}

  async sendWelcome(id: string, name: string) {
    return this.notify.send(
      { id },
      { type: 'announcement', title: 'Welcome', message: `Welcome, ${name}!` },
      { channels: ['inApp'] },
    );
  }
}
```

Ini menunggu (*await*) jalur pengiriman, termasuk setiap pemanggilan saluran lokal. Periksa status yang dikembalikan dan hasil per saluran; promise yang terselesaikan (*resolved*) bukanlah bukti pengiriman ke penerima. Daftarkan implementasi email/SMS/push sebelum memilih ID saluran tersebut.

## Pod worker — mengonsumsi dan mengirim {#worker-pod--consuming-and-delivering}

`NotificationsModule.forWorker({ targetResolver, persister, realtimeSignaler, workerOptions })` mengaliaskan token penyedia aplikasi dan mendaftarkan worker. Ini tidak menjalankan worker maupun mengonfigurasi transport perpesanan. Host memanggil `start(rawRedis, options?)`; `stop()` menunggu paling lama sepuluh detik untuk loop konsumsi, dan tidak membatalkan pekerjaan aplikasi sembarang yang masih berjalan.

Worker mengharapkan catatan `NotificationEvent` dan menulis melalui persister yang disediakan sebelum memberi sinyal kepada klien. Worker tidak me-render template, memanggil saluran email/SMS/push, atau memanggil kebijakan preferensi/pembatasan laju (*rate-limit*) milik layanan produsen.

Ada juga celah saat startup: worker membuat stream/group-nya tetapi tidak mendaftarkan pola stream-nya di registri pola aktif Rotif. Publisher melewati pola yang tidak cocok dan wrapper-nya mengabaikan hasil tersebut. Jangan perlakukan `forWorker` ditambah `NotificationPublisher` sebagai penyiapan pengiriman yang lengkap pada server Redis yang kosong. Verifikasi perutean (*routing*), consumer group, catatan tersimpan, dan perilaku percobaan ulang melalui jalur normal aplikasi. Saat ini paket tidak menyediakan satu factory modul tunggal yang membangun keseluruhan kontrak ini.

## Saluran kustom — mis. email SMTP {#a-custom-channel--eg-smtp-email}

Untuk SMTP, gunakan paket [titan-mailer](../modules/mailer.mdx) yang sudah ada. `MailerEmailChannel` dari `@omnitron-dev/titan-mailer/notifications` mengadaptasi `MailerService` ke registri saluran. Untuk pengiriman persisten yang ditangguhkan, gunakan `MailDeliveryWorker`-nya dengan outbox aplikasi atau `PostgresMailOutbox`.

`AbstractEmailChannel`, `AbstractSMSChannel`, dan `AbstractPushChannel` milik paket notifikasi adalah titik ekstensi. Dependensi peer pustaka opsional tidak menginstal penyedia untuk SendGrid, SES, Twilio, FCM, atau APNS. Saluran kustom harus mengelola sendiri inisialisasi transport, error, dan penutupannya; pendaftaran saja tidak menyediakan transaksi percobaan ulang yang persisten.

## Catatan penghubungan lintas-modul {#cross-module-wiring-notes}

| Aspek | Pemilik sebenarnya |
| --- | --- |
| Preferensi dan pemeriksaan rate | Jalur `NotificationsService.send`; port aplikasi event worker memerlukan kebijakannya sendiri |
| Rendering | Pemanggil menjalankan `TemplateEngine`; `send` menerima payload yang sudah di-render |
| Pengiriman saluran | Saluran terdaftar dipanggil di dalam `send`; konsumen/outbox terpisah diperlukan untuk pekerjaan yang ditangguhkan |
| Start/stop worker | Host memanggil metode secara eksplisit dengan klien Redis milik pemanggil |
| Kesehatan (Health) | Resolve `NOTIFICATIONS_HEALTH` dan daftarkan ke HealthService secara eksplisit |
| Topik siklus hidup | `titan-events` opsional; berbeda dari topik transport Rotif |
| Percobaan ulang dan DLQ | Spesifik transport; event worker mengakui pesan bermasalah (*poison message*) setelah `maxDeliveries` alih-alih berbagi kebijakan DLQ Rotif |
| Penjadwalan | Menunda publikasi transport; saluran lokal di dalam `send` tetap berjalan segera |

## Daftar periksa produksi {#production-checklist}

- Pilih satu kontrak pesan dan telusuri produsen, perutean, konsumen, serta hasil akhirnya.
- Uji dengan instance Redis yang kosong agar pendaftaran pola yang sudah ada sebelumnya tidak menyembunyikan penyiapan yang terlewat.
- Daftarkan ID saluran yang persis sama beserta implementasi konkret yang diperlukan.
- Simpan kebijakan preferensi dan percobaan ulang yang persisten pada lapisan yang benar-benar melakukan pengiriman.
- Atur retensi untuk jalur yang dipilih: nilai default event worker berbeda dari pengaturan Rotif/DLQ secara umum.
- Amati hasil tertunda (*pending*), gagal (*failed*), dan diterima (*accepted*) secara terpisah; jangan menyamakan penerimaan broker dengan pengiriman ke kotak masuk.
- Hentikan penerimaan baru dan perhitungkan pekerjaan yang masih berjalan sebelum menutup dependensi.

## Lihat juga {#see-also}

- [`titan-notifications`](../modules/notifications.mdx) — referensi lengkap
- [`titan-events`](../modules/events.mdx) — event dalam-proses yang dipancarkan produsen
- [`titan-ratelimit`](../modules/ratelimit.mdx) — dukungan pembatasan laju (*rate-limit*) alternatif
- [`titan-redis`](../modules/redis.mdx) — transport Rotif berjalan di atas ini

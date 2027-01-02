---
sidebar_position: 5
id: "id/titan/recipes/notifications-pipeline"
slug: "/id/docs/titan/recipes/notifications-pipeline"
title: "Pipeline notifikasi"
description: "Membedakan pengiriman channel lokal, worker event notifikasi, dan outbox email yang persisten."
locale: "id"
canonicalId: "titan/recipes/notifications-pipeline"
canonicalSha256: "26b65c1f0272e43c"
---

# Pipeline notifikasi {#notifications-pipeline}

Paket ini mengekspos beberapa jalur notifikasi dengan kontrak yang berbeda. Pilih
satu secara eksplisit: `NotificationsService.send` dapat mengirim langsung di dalam pemanggil,
worker event memersistensikan dan memberi sinyal pada rekaman aplikasi, dan `titan-mailer`
menyediakan worker outbox SMTP persisten yang terpisah. Semuanya bukanlah tahapan yang
dapat saling dipertukarkan dari sebuah pipeline yang dirakit secara otomatis.

## Struktur {#shape}

| Jalur | Input | Pekerjaan yang dilakukan |
| --- | --- | --- |
| `NotificationsService.send` | Penerima `{ id }`, payload `{ type, title, message }`, opsi pengiriman | Pemeriksaan rate/preferensi/router opsional, publikasi transport, dan pemanggilan channel lokal |
| `NotificationPublisher` / worker event | `NotificationEvent` dengan penargetan, `category`, `body`, `sourceApp` | Publikasi stream; worker eksplisit me-resolve pengguna, memersistensikan, dan memberi sinyal |
| Worker outbox email | ID pengiriman persisten yang buram (opaque) | Mengklaim rekaman SQL, mengirim melalui MailerService, mencatat hasil, dan melakukan percobaan ulang |

Template memerlukan pemanggilan `TemplateEngine.render` secara eksplisit. Worker event
tidak memasang penyedia SMTP, SMS, atau push.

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

Jalur outbox SMTP memisahkan pengiriman dari permintaan dan menjaga atomisitas
status bisnis. Penerimaan SMTP dan commit SQL tetap tidak dapat membentuk satu transaksi
terdistribusi; jaminan pengiriman yang didokumentasikan adalah at-least-once saat pemulihan.

## `AppModule` — produser (pod API) {#appmodule--producer-api-pod}

Sebuah modul untuk pengiriman langsung di dalam aplikasi (in-app):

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

Gunakan ID channel terdaftar yang persis sama, yaitu `inApp`. `NotificationsService.send`
akan beralih ke `defaultChannels` ketika `options.channels` tidak disertakan (atau teruskan
`channels` secara eksplisit pada pemanggilan / sediakan sebuah router). Jika konsumen transport
diperlukan, daftarkan secara eksplisit dan verifikasi konfirmasi (acknowledgement) publikasi.

## Sisi produser — memancarkan notifikasi {#producer-side--emitting-a-notification}

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { NOTIFICATIONS_SERVICE, type NotificationsService }
  from '@omnitron-dev/titan-notifications';

@Service({ name: 'welcome.notifications' })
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

Ini menunggu jalur pengiriman hingga selesai, termasuk pemanggilan channel lokal apa pun. Periksa
status yang dikembalikan dan hasil per channel; promise yang terselesaikan bukanlah bukti pengiriman
ke penerima. Daftarkan implementasi email/SMS/push sebelum memilih ID channel tersebut.

## Pod worker — mengonsumsi dan mengirim {#worker-pod--consuming-and-delivering}

`NotificationsModule.forWorker({ targetResolver, persister, realtimeSignaler,
workerOptions })` mengaliaskan token penyedia aplikasi dan mendaftarkan worker.
Metode ini tidak menjalankan worker maupun mengonfigurasi transport pesan. Host memanggil
`start(rawRedis, options?)`; `stop()` menunggu paling lama sepuluh detik agar loop konsumsi
selesai, dan tidak membatalkan pekerjaan aplikasi sembarang yang masih berjalan.

Worker mengharapkan rekaman `NotificationEvent` dan menulis melalui persister yang
disediakan sebelum memberi sinyal kepada klien. Worker ini tidak merender template, memanggil channel
email/SMS/push, atau menjalankan kebijakan preferensi/pembatasan laju (rate-limit) milik layanan produser.

Ada juga celah saat startup: worker membuat stream/grup-nya, tetapi tidak
mendaftarkan pola stream-nya di registri pola aktif Rotif. Publisher
melewati pola yang tidak cocok dan wrapper-nya mengabaikan hasil tersebut. Jangan perlakukan
`forWorker` ditambah `NotificationPublisher` sebagai penyiapan pengiriman yang lengkap pada server
Redis kosong. Verifikasi perutean, grup konsumen, rekaman tersimpan, dan perilaku percobaan ulang
melalui jalur normal aplikasi. Saat ini paket belum menyediakan satu pun
factory modul tunggal yang membangun keseluruhan kontrak ini.

## Channel kustom — misalnya email SMTP {#a-custom-channel--eg-smtp-email}

Untuk SMTP, gunakan paket [titan-mailer](../modules/mailer.mdx) yang sudah ada.
`MailerEmailChannel` dari `@omnitron-dev/titan-mailer/notifications` mengadaptasikan
`MailerService` ke registri channel. Untuk pengiriman persisten yang ditangguhkan, gunakan
`MailDeliveryWorker`-nya dengan outbox aplikasi atau `PostgresMailOutbox`.

`AbstractEmailChannel`, `AbstractSMSChannel`, dan `AbstractPushChannel` milik paket notifikasi
merupakan titik ekstensi. Peer pustaka opsional tidak memasang penyedia
untuk SendGrid, SES, Twilio, FCM, atau APNS. Channel kustom harus mengelola sendiri
inisialisasi transport, error, dan penghentiannya (shutdown); pendaftaran saja tidak
menyediakan transaksi percobaan ulang yang persisten.

## Catatan penghubungan lintas modul {#cross-module-wiring-notes}

| Aspek | Pemilik sebenarnya |
| --- | --- |
| Preferensi dan pemeriksaan rate | Jalur `NotificationsService.send`; port aplikasi worker event memerlukan kebijakannya sendiri |
| Rendering | Pemanggil memanggil `TemplateEngine`; `send` menerima payload yang sudah dirender |
| Pengiriman channel | Channel terdaftar dipanggil di dalam `send`; diperlukan konsumen/outbox terpisah untuk pekerjaan yang ditangguhkan |
| Start/stop worker | Host memanggil metode eksplisit dengan klien Redis milik pemanggil |
| Kesehatan (Health) | Resolve `NOTIFICATIONS_HEALTH` dan daftarkan secara eksplisit ke HealthService |
| Topik siklus hidup | `titan-events` opsional; berbeda dari topik transport Rotif |
| Percobaan ulang dan DLQ | Spesifik terhadap transport; worker event mengonfirmasi (acknowledge) pesan bermasalah (poison message) setelah `maxDeliveries` alih-alih berbagi kebijakan DLQ Rotif |
| Penjadwalan | `RotifTransport` menunda pengiriman penuh (termasuk channel lokal) melalui `scheduledDelivery`; transport tanpa `scheduledDelivery` menolak pengiriman terjadwal di masa mendatang ketika channel lokal dikonfigurasi |

## Daftar periksa produksi {#production-checklist}

- Pilih satu kontrak pesan dan telusuri produser, perutean, konsumen, serta hasil akhirnya.
- Uji dengan instance Redis kosong agar pendaftaran pola yang sudah ada sebelumnya tidak menyembunyikan penyiapan yang terlewat.
- Daftarkan ID channel yang tepat dan implementasi konkret yang diperlukan.
- Simpan kebijakan preferensi dan percobaan ulang yang persisten pada lapisan yang benar-benar melakukan pengiriman.
- Tetapkan retensi untuk jalur yang dipilih: nilai default worker event berbeda dari pengaturan umum Rotif/DLQ.
- Amati hasil pending, failed, dan accepted secara terpisah; jangan menyebut penerimaan broker sebagai pengiriman ke kotak masuk.
- Hentikan penerimaan permintaan baru dan tangani pekerjaan yang masih berjalan sebelum menutup dependensi.

## Lihat juga {#see-also}

- [`titan-notifications`](../modules/notifications.mdx) — referensi lengkap
- [`titan-events`](../modules/events.mdx) — event dalam proses yang dipancarkan produser
- [`titan-ratelimit`](../modules/ratelimit.mdx) — dukungan pembatasan laju alternatif
- [`titan-redis`](../modules/redis.mdx) — transport Rotif berjalan di atas ini

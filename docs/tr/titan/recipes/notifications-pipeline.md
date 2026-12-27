---
sidebar_position: 5
id: "tr/titan/recipes/notifications-pipeline"
slug: "/tr/docs/titan/recipes/notifications-pipeline"
title: "Bildirim hattı"
description: "Yerel kanal teslimatını, bildirim olayı worker'larını ve kalıcı e-posta giden kutularını ayırt edin."
locale: "tr"
canonicalId: "titan/recipes/notifications-pipeline"
canonicalSha256: "2b04b38af95a3724"
---

# Bildirim hattı {#notifications-pipeline}

Paket, farklı sözleşmelere sahip çeşitli bildirim yolları sunar. Bunlardan birini
açıkça seçin: `NotificationsService.send` çağıran tarafın içinde teslimat yapabilir,
olay worker'ı uygulama kayıtlarını kalıcı hale getirip sinyal gönderir ve `titan-mailer`
ayrı bir kalıcı SMTP giden kutusu (outbox) worker'ı sağlar. Bunlar, otomatik olarak
bir araya getirilen bir hattın birbirinin yerine geçebilir aşamaları değildir.

## Yapı {#shape}

| Yol | Girdi | Yapılan iş |
| --- | --- | --- |
| `NotificationsService.send` | Alıcı `{ id }`, yük `{ type, title, message }`, gönderim seçenekleri | İsteğe bağlı hız/tercih/yönlendirici kontrolleri, aktarım (transport) yayını ve yerel kanal çağrıları |
| `NotificationPublisher` / olay worker'ı | Hedefleme, `category`, `body`, `sourceApp` içeren `NotificationEvent` | Akış (stream) yayını; açık worker kullanıcıları çözümler, kalıcı hale getirir ve sinyal gönderir |
| E-posta giden kutusu worker'ı | Opak kalıcı teslimat kimliği | SQL kaydını üstlenir, MailerService üzerinden gönderir, sonucu kaydeder ve yeniden dener |

Şablonlar açık bir `TemplateEngine.render` çağrısı gerektirir. Olay worker'ı SMTP,
SMS veya anlık bildirim (push) sağlayıcılarını kurmaz.

## Mimari {#architecture}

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

SMTP giden kutusu yolu, teslimatı isteklerden ayırır ve iş durumu atomikliğini
korur. SMTP kabulü ve SQL commit işlemi yine de tek bir dağıtık işlem (transaction)
oluşturamaz; belgelenen teslimat garantisi kurtarma altında en az bir kez (at-least-once)
teslimattır.

## `AppModule` — üretici (API pod'u) {#appmodule--producer-api-pod}

Doğrudan uygulama içi teslimat için bir modül:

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

Kayıtlı tam kanal kimliği olan `inApp` değerini kullanın. `defaultChannels` seçeneklerde
tanımlanır ancak `send` tarafından kullanılmaz; kanalları çağrı sırasında iletin veya
bir yönlendirici (router) sağlayın. Aktarım tüketicileri gerekiyorsa bunları açıkça
kaydedin ve yayın onaylarını doğrulayın.

## Üretici tarafı — bildirim yayma {#producer-side--emitting-a-notification}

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

Bu işlem, yerel kanal çağrıları dahil olmak üzere gönderim yolunu bekler (`await`).
Dönen durumu ve kanal bazlı sonuçları inceleyin; çözümlenmiş bir promise alıcıya
teslimat anlamına gelmez. E-posta/SMS/push kanal kimliklerini seçmeden önce ilgili
gerçeklemeleri kaydedin.

## Worker pod'u — tüketim ve teslimat {#worker-pod--consuming-and-delivering}

`NotificationsModule.forWorker({ targetResolver, persister, realtimeSignaler,
workerOptions })` uygulama sağlayıcı token'larını takma adla eşler (alias) ve
worker'ı kaydeder. Worker'ı başlatmaz ve mesajlaşma aktarımı (transport) yapılandırmaz.
Barındırıcı (host) `start(rawRedis, options?)` yöntemini çağırır; `stop()` tüketim
döngüsü için en fazla on saniye bekler ve çalışmaya devam eden rastgele uygulama
işlerini iptal etmez.

Worker, `NotificationEvent` kayıtlarını bekler ve istemcilere sinyal göndermeden önce
sağlanan `persister` aracılığıyla veriyi yazar. Şablonları işlemez (render etmez),
e-posta/SMS/push kanallarını çağırmaz veya üretici servisin tercih/hız sınırı
(rate-limit) politikalarını çalıştırmaz.

Ayrıca bir başlangıç boşluğu da vardır: worker kendi akışını/grubunu oluşturur ancak
akış desenini (pattern) Rotif'in aktif desen kayıt defterine kaydetmez. Yayıncı,
eşleşmeyen desenleri atlar ve sarmalayıcısı (wrapper) bu sonucu yok sayar. Boş bir
Redis sunucusunda `forWorker` ile `NotificationPublisher` birleşimini eksiksiz bir
teslimat kurulumu olarak değerlendirmeyin. Yönlendirme, tüketici grubu, saklanan kayıt
ve yeniden deneme davranışını uygulamanın olağan yolu üzerinden doğrulayın. Paket şu
anda bu sözleşmenin tamamını kuran tek bir modül fabrikası sunmamaktadır.

## Özel bir kanal — örn. SMTP e-postası {#a-custom-channel--eg-smtp-email}

SMTP için mevcut [titan-mailer](../modules/mailer.mdx) paketini kullanın.
`@omnitron-dev/titan-mailer/notifications` içindeki `MailerEmailChannel`, bir
`MailerService` örneğini kanal kayıt defterine uyarlar. Ertelenmiş kalıcı teslimat
için `MailDeliveryWorker` bileşenini bir uygulama giden kutusu (outbox) veya
`PostgresMailOutbox` ile kullanın.

Bildirim paketindeki `AbstractEmailChannel`, `AbstractSMSChannel` ve
`AbstractPushChannel` sınıfları genişletme noktalarıdır. İsteğe bağlı kütüphane eş
bağımlılıkları (peer dependencies) SendGrid, SES, Twilio, FCM veya APNS için
sağlayıcıları kurmaz. Özel bir kanal kendi aktarım başlatmasını, hatalarını ve
kapatma işlemlerini üstlenmelidir; yalnızca kayıt işlemi kalıcı bir yeniden deneme
işlemi (transaction) sağlamaz.

## Modüller arası bağlantı notları {#cross-module-wiring-notes}

| Konu | Asıl sorumlu |
| --- | --- |
| Tercihler ve hız kontrolleri | `NotificationsService.send` yolu; olay worker'ı uygulama portları kendi politikalarına ihtiyaç duyar |
| Şablon işleme (Rendering) | Çağıran `TemplateEngine` çağırır; `send` işlenmiş yükü alır |
| Kanal teslimatı | `send` içinde kayıtlı kanal çağrılır; ertelenmiş işler için ayrı tüketici/giden kutusu gerekir |
| Worker başlatma/durdurma | Barındırıcı, çağıranın sahip olduğu bir Redis istemcisi ile açık yöntemleri çağırır |
| Sağlık (Health) | `NOTIFICATIONS_HEALTH` token'ını çözümleyin ve HealthService'e açıkça kaydedin |
| Yaşam döngüsü konuları | İsteğe bağlı `titan-events`; Rotif aktarım konularından ayrıdır |
| Yeniden deneme ve DLQ | Aktarıma özgüdür; olay worker'ı, Rotif DLQ politikasını paylaşmak yerine `maxDeliveries` sonrasında bozuk (poison) mesajları onaylar |
| Zamanlama | Aktarım yayınını geciktirir; `send` içindeki yerel kanallar yine de hemen çalışır |

## Üretim kontrol listesi {#production-checklist}

- Tek bir mesaj sözleşmesi seçin ve üretici, yönlendirme, tüketici ve nihai sonucu izleyin.
- Önceden var olan desen kayıtlarının eksik kurulumu gizlememesi için boş bir Redis örneği ile test edin.
- Tam kanal kimliklerini ve gerekli somut gerçeklemeleri kaydedin.
- Tercih politikasını ve kalıcı yeniden denemeleri teslimatı fiilen gerçekleştiren katmanda tutun.
- Seçilen yol için saklama (retention) süresini ayarlayın: olay worker'ı varsayılanları genel Rotif/DLQ ayarlarından farklıdır.
- Bekleyen, başarısız ve kabul edilen sonuçları ayrı ayrı gözlemleyin; aracı (broker) kabulünü gelen kutusu teslimatı olarak adlandırmayın.
- Bağımlılıkları kapatmadan önce kabulü durdurun ve bekleyen işleri hesaba katın.

## Ayrıca bakınız {#see-also}

- [`titan-notifications`](../modules/notifications.mdx) — tam referans
- [`titan-events`](../modules/events.mdx) — üreticinin yaydığı süreç içi olaylar
- [`titan-ratelimit`](../modules/ratelimit.mdx) — alternatif hız sınırı altyapısı
- [`titan-redis`](../modules/redis.mdx) — Rotif aktarımı bunun üzerinde çalışır

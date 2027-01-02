---
sidebar_position: 5
id: "tr/titan/recipes/notifications-pipeline"
slug: "/tr/docs/titan/recipes/notifications-pipeline"
title: "Bildirim hattı"
description: "Yerel kanal teslimatını, bildirim olayı worker'larını ve kalıcı e-posta outbox'larını birbirinden ayırt edin."
locale: "tr"
canonicalId: "titan/recipes/notifications-pipeline"
canonicalSha256: "26b65c1f0272e43c"
---

# Bildirim hattı {#notifications-pipeline}

Paket, farklı sözleşmelere sahip çeşitli bildirim yolları sunar. Bunlardan birini
açıkça seçin: `NotificationsService.send` çağrıyı yapan tarafta teslimat yapabilir,
olay worker'ı uygulama kayıtlarını kalıcı olarak saklar ve sinyal gönderir,
`titan-mailer` ise ayrı bir kalıcı SMTP outbox worker'ı sağlar. Bunlar otomatik
olarak bir araya getirilen tek bir hattın birbirinin yerine geçebilen aşamaları değildir.

## Yapı {#shape}

| Yol | Girdi | Yapılan iş |
| --- | --- | --- |
| `NotificationsService.send` | Alıcı `{ id }`, yük `{ type, title, message }`, gönderim seçenekleri | İsteğe bağlı hız/tercih/yönlendirici kontrolleri, taşıma yayını ve yerel kanal çağrıları |
| `NotificationPublisher` / olay worker'ı | Hedefleme, `category`, `body`, `sourceApp` içeren `NotificationEvent` | Akış (stream) yayını; açıkça başlatılan worker kullanıcıları çözümler, kalıcılaştırır ve sinyal gönderir |
| E-posta outbox worker'ı | Opak kalıcı teslimat kimliği (ID) | SQL kaydını üstlenir, MailerService üzerinden gönderir, sonucu kaydeder ve yeniden dener |

Şablonlar açık bir `TemplateEngine.render` çağrısı gerektirir. Olay worker'ı
SMTP, SMS veya anlık bildirim (push) sağlayıcılarını kurmaz.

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

SMTP outbox yolu teslimatı isteklerden ayırır ve iş durumu atomikliğini
korur. Yine de SMTP kabulü ile SQL commit işlemi tek bir dağıtık işlem
oluşturamaz; belgelenen teslimat garantisi, kurtarma koşulları altında en az bir kez (at-least-once) teslimattır.

## `AppModule` — üretici (API pod) {#appmodule--producer-api-pod}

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

Tam olarak kayıtlı `inApp` kanal kimliğini kullanın. `options.channels`
belirtilmediğinde `NotificationsService.send` varsayılan olarak `defaultChannels`
değerine geri döner (alternatif olarak çağrıda `channels` parametresini açıkça
geçin veya bir yönlendirici sağlayın). Taşıma tüketicileri gerekiyorsa bunları
açıkça kaydedin ve yayın onaylarını doğrulayın.

## Üretici tarafı — bildirim yayımlama {#producer-side--emitting-a-notification}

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

Bu çağrı, yerel kanal çağrıları da dahil olmak üzere gönderim yolunu bekler.
Döndürülen durumu ve kanal bazındaki sonuçları inceleyin; çözümlenmiş (resolved)
bir promise, alıcıya teslimat anlamına gelmez. E-posta/SMS/push kanal kimliklerini
seçmeden önce ilgili uygulamaları kaydedin.

## Worker pod — tüketme ve teslim etme {#worker-pod--consuming-and-delivering}

`NotificationsModule.forWorker({ targetResolver, persister, realtimeSignaler,
workerOptions })` uygulama sağlayıcı token'larını takma adla eşler ve worker'ı kaydeder.
Ne worker'ı başlatır ne de bir mesajlaşma taşıma katmanını yapılandırır. Ana uygulama
`start(rawRedis, options?)` çağrısını yapar; `stop()` tüketim döngüsü için en fazla
on saniye bekler ve halen çalışmakta olan keyfi uygulama işlerini iptal etmez.

Worker `NotificationEvent` kayıtlarını bekler ve istemcilere sinyal göndermeden önce
sağlanan kalıcılaştırıcı (persister) üzerinden yazma işlemi yapar. Şablonları işlemez,
e-posta/SMS/push kanallarını çağırmaz veya üretici servisin tercih/hız sınırı
politikalarını çalıştırmaz.

Ayrıca bir başlangıç boşluğu vardır: worker kendi akışını ve grubunu oluşturur ancak
akış desenini Rotif'in aktif desen kayıt defterine kaydetmez. Yayıncı eşleşmeyen
desenleri atlar ve sarmalayıcısı bu sonucu yok sayar. Boş bir Redis sunucusunda
`forWorker` ile `NotificationPublisher` ikilisini eksiksiz bir teslimat kurulumu
olarak değerlendirmeyin. Yönlendirmeyi, tüketici grubunu, saklanan kaydı ve yeniden
deneme davranışını uygulamanın olağan yolu üzerinden doğrulayın. Paket şu anda tüm bu
sözleşmeyi tek başına kuran bir modül fabrikası sunmamaktadır.

## Özel bir kanal — örn. SMTP e-posta {#a-custom-channel--eg-smtp-email}

SMTP için mevcut [titan-mailer](../modules/mailer.mdx) paketini kullanın.
`@omnitron-dev/titan-mailer/notifications` içindeki `MailerEmailChannel`, bir
`MailerService` örneğini kanal kayıt defterine uyarlar. Ertelenmiş kalıcı teslimat
için paket içindeki `MailDeliveryWorker` bileşenini bir uygulama outbox'ı veya
`PostgresMailOutbox` ile birlikte kullanın.

Bildirim paketindeki `AbstractEmailChannel`, `AbstractSMSChannel` ve
`AbstractPushChannel` birer genişletme noktasıdır. İsteğe bağlı kütüphane eş
bağımlılıkları SendGrid, SES, Twilio, FCM veya APNS için sağlayıcı kurmaz. Özel
bir kanal kendi taşıma başlatma, hata yönetimi ve kapatma süreçlerinden sorumlu
olmalıdır; yalnızca kayıt işlemi kalıcı bir yeniden deneme işlemi sağlamaz.

## Modüller arası bağlama notları {#cross-module-wiring-notes}

| Konu | Asıl sorumlu |
| --- | --- |
| Tercihler ve hız kontrolleri | `NotificationsService.send` yolu; olay worker'ı uygulama portlarının kendi politikalarına ihtiyacı vardır |
| İşleme (Rendering) | Çağıran taraf `TemplateEngine` çağırır; `send` işlenmiş yükü alır |
| Kanal teslimatı | Kayıtlı kanal `send` içinde çağrılır; ertelenmiş işler için ayrı tüketici/outbox gerekir |
| Worker başlatma/durdurma | Ana uygulama, çağıran tarafa ait bir Redis istemcisi ile açık metotları çağırır |
| Sağlık | `NOTIFICATIONS_HEALTH` token'ını çözümleyin ve HealthService'e açıkça kaydedin |
| Yaşam döngüsü konuları | İsteğe bağlı `titan-events`; Rotif taşıma konularından farklıdır |
| Yeniden deneme ve DLQ | Taşıma katmanına özgüdür; olay worker'ı Rotif DLQ politikasını paylaşmak yerine `maxDeliveries` sonrasında zehirli mesajları onaylar |
| Zamanlama | `RotifTransport`, `scheduledDelivery` aracılığıyla tam dağıtımı (yerel kanallar dahil) erteler; `scheduledDelivery` desteği olmayan taşımalar yerel kanallar yapılandırıldığında gelecek zamanlı gönderimleri reddeder |

## Üretim kontrol listesi {#production-checklist}

- Tek bir mesaj sözleşmesi seçin ve üretici, yönlendirme, tüketici ve nihai sonucu uçtan uca izleyin.
- Önceden var olan desen kayıtlarının eksik kurulumu gizleyememesi için boş bir Redis örneğiyle test edin.
- Tam kanal kimliklerini ve gerekli somut uygulamaları kaydedin.
- Tercih politikasını ve kalıcı yeniden denemeleri gerçekten teslimatı gerçekleştiren katmanda tutun.
- Seçilen yol için saklama (retention) süresini ayarlayın: olay worker'ı varsayılanları genel Rotif/DLQ ayarlarından farklıdır.
- Bekleyen, başarısız ve kabul edilen sonuçları ayrı ayrı gözlemleyin; aracı kabulünü gelen kutusuna teslimat olarak adlandırmayın.
- Bağımlılıkları kapatmadan önce yeni kabulü durdurun ve bekleyen işleri hesaba katın.

## Ayrıca bakınız {#see-also}

- [`titan-notifications`](../modules/notifications.mdx) — tam başvuru kılavuzu
- [`titan-events`](../modules/events.mdx) — üreticinin yaydığı süreç içi olaylar
- [`titan-ratelimit`](../modules/ratelimit.mdx) — alternatif hız sınırı altyapısı
- [`titan-redis`](../modules/redis.mdx) — Rotif taşıma katmanı bunun üzerinde çalışır

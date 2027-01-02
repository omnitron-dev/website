---
sidebar_position: 5
id: "uk/titan/recipes/notifications-pipeline"
slug: "/uk/docs/titan/recipes/notifications-pipeline"
title: "Конвеєр сповіщень"
description: "Розрізнення локального доставляння каналами, воркерів подій сповіщень та надійних вихідних поштових черг."
locale: "uk"
canonicalId: "titan/recipes/notifications-pipeline"
canonicalSha256: "26b65c1f0272e43c"
---

# Конвеєр сповіщень {#notifications-pipeline}

Пакет надає кілька шляхів надсилання сповіщень із різними контрактами. Оберіть
один із них явно: `NotificationsService.send` може виконувати доставляння безпосередньо
в коді виклику, воркер подій зберігає записи застосунку та надсилає сигнали, а
`titan-mailer` надає окремого надійного воркера вихідної SMTP-черги. Це не
взаємозамінні етапи автоматично зібраного конвеєра.

## Структура {#shape}

| Шлях | Вхідні дані | Виконувана робота |
| --- | --- | --- |
| `NotificationsService.send` | Отримувач `{ id }`, корисне навантаження `{ type, title, message }`, параметри надсилання | Необов'язкові перевірки частоти, налаштувань і маршрутизатора, публікація в транспорт і виклики локальних каналів |
| `NotificationPublisher` / воркер подій | `NotificationEvent` з адресацією, `category`, `body`, `sourceApp` | Публікація в потік; явний воркер визначає користувачів, зберігає записи та надсилає сигнали |
| Воркер вихідної поштової черги | Непрозорий ідентифікатор надійного доставляння | Захоплює SQL-запис, надсилає через MailerService, фіксує результат і виконує повторні спроби |

Шаблони потребують явного виклику `TemplateEngine.render`. Воркер подій не
встановлює провайдерів SMTP, SMS або push-сповіщень.

## Архітектура {#architecture}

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

Шлях вихідної SMTP-черги відокремлює доставляння від запитів і зберігає
атомарність стану бізнес-логіки. Проте прийняття SMTP-сервером і фіксація в SQL
все одно не можуть утворювати єдину розподілену транзакцію; задокументованою
гарантією доставляння є «щонайменше один раз» (at-least-once) під час відновлення.

## `AppModule` — продюсер (API-под) {#appmodule--producer-api-pod}

Модуль для прямого доставляння всередині застосунку:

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

Використовуйте точний зареєстрований ідентифікатор каналу `inApp`.
`NotificationsService.send` повертається до `defaultChannels`, якщо параметр
`options.channels` не вказано (або передайте `channels` явно під час виклику чи
надайте маршрутизатор). Якщо потрібні споживачі транспорту, зареєструйте їх явно
та перевіряйте підтвердження публікації.

## Сторона продюсера — надсилання сповіщення {#producer-side--emitting-a-notification}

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

Цей виклик очікує завершення шляху надсилання, включно з усіма викликами
локальних каналів. Перевіряйте повернений статус і результати для кожного каналу;
успішно виконаний проміс не означає доставляння отримувачу. Зареєструйте
реалізації email, SMS або push перед тим, як обирати відповідні ідентифікатори каналів.

## Воркер-под — споживання та доставляння {#worker-pod--consuming-and-delivering}

`NotificationsModule.forWorker({ targetResolver, persister, realtimeSignaler,
workerOptions })` створює псевдоніми для токенів провайдерів застосунку та
реєструє воркера. Він не запускає воркера й не налаштовує транспорт обміну
повідомленнями. Хост викликає `start(rawRedis, options?)`; метод `stop()` очікує
щонайбільше десять секунд завершення циклу споживання та не скасовує довільну
роботу застосунку, яка ще триває.

Воркер очікує записи `NotificationEvent` і записує їх через переданий
persister перед надсиланням сигналів клієнтам. Він не рендерить шаблони, не
викликає канали email, SMS або push і не застосовує політики налаштувань чи
обмеження частоти сервісу продюсера.

Існує також прогалина під час запуску: воркер створює свій потік і групу, але
не реєструє шаблон свого потоку в реєстрі активних шаблонів Rotif. Видавець
пропускає невідповідні шаблони, а його обгортка ігнорує цей результат. Не
розглядайте поєднання `forWorker` і `NotificationPublisher` як повністю готову
конфігурацію доставляння на порожньому сервері Redis. Перевіряйте маршрутизацію,
групу споживачів, збережений запис і поведінку повторних спроб через звичайний
шлях застосунку. Наразі пакет не містить єдиної фабрики модулів, яка б
налаштовувала весь цей контракт.

## Власний канал — наприклад, електронна пошта через SMTP {#a-custom-channel--eg-smtp-email}

Для SMTP використовуйте наявний пакет [titan-mailer](../modules/mailer.mdx).
`MailerEmailChannel` з `@omnitron-dev/titan-mailer/notifications` адаптує
`MailerService` до реєстру каналів. Для відкладеного надійного доставляння
використовуйте його `MailDeliveryWorker` із вихідною чергою застосунку або
`PostgresMailOutbox`.

Класи `AbstractEmailChannel`, `AbstractSMSChannel` та `AbstractPushChannel` із
пакета сповіщень є точками розширення. Необов'язкові peer-залежності бібліотеки
не встановлюють провайдерів для SendGrid, SES, Twilio, FCM чи APNS. Власний канал
має самостійно керувати ініціалізацією транспорту, обробкою помилок і
завершенням роботи; сама лише реєстрація не забезпечує надійної транзакції з
повторними спробами.

## Нотатки щодо міжмодульного зв'язування {#cross-module-wiring-notes}

| Аспект | Фактичний власник |
| --- | --- |
| Перевірки налаштувань і частоти | Шлях `NotificationsService.send`; портам застосунку у воркері подій потрібна власна політика |
| Рендеринг | Сторона виклику запускає `TemplateEngine`; `send` приймає вже відрендерене корисне навантаження |
| Доставляння каналом | Зареєстрований канал викликається в `send`; для відкладеної роботи потрібен окремий споживач або вихідна черга |
| Запуск і зупинка воркера | Хост викликає явні методи з клієнтом Redis, яким володіє сторона виклику |
| Перевірка справності | Отримайте `NOTIFICATIONS_HEALTH` і явно зареєструйте його в HealthService |
| Теми життєвого циклу | Необов'язковий `titan-events`; відрізняються від транспортних тем Rotif |
| Повторні спроби та DLQ | Залежить від транспорту; воркер подій підтверджує проблемні повідомлення після `maxDeliveries`, а не використовує спільну політику DLQ Rotif |
| Планування | `RotifTransport` відкладає повну відправку (включно з локальними каналами) через `scheduledDelivery`; транспорти без `scheduledDelivery` відхиляють заплановані на майбутнє надсилання, якщо налаштовано локальні канали |

## Чекліст для продакшену {#production-checklist}

- Оберіть один контракт повідомлень і простежте продюсера, маршрутизацію, споживача та кінцевий результат.
- Проводьте тестування на порожньому екземплярі Redis, щоб попередньо зареєстровані шаблони не приховували відсутніх налаштувань.
- Зареєструйте точні ідентифікатори каналів і потрібні конкретні реалізації.
- Розміщуйте політику налаштувань і надійні повторні спроби на тому рівні, який безпосередньо виконує доставляння.
- Налаштуйте строк зберігання для обраного шляху: типові значення воркера подій відрізняються від загальних параметрів Rotif/DLQ.
- Відстежуйте результати в очікуванні, помилки та прийняті повідомлення окремо; не прирівнюйте прийняття брокером до доставляння у вхідні.
- Зупиніть приймання нових завдань і врахуйте незавершену роботу перед закриттям залежностей.

## Дивіться також {#see-also}

- [`titan-notifications`](../modules/notifications.mdx) — повний довідник
- [`titan-events`](../modules/events.mdx) — внутрішньопроцесні події, які генерує продюсер
- [`titan-ratelimit`](../modules/ratelimit.mdx) — альтернативний бекенд обмеження частоти
- [`titan-redis`](../modules/redis.mdx) — основа для роботи транспорту Rotif

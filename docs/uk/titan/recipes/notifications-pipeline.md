---
sidebar_position: 5
id: "uk/titan/recipes/notifications-pipeline"
slug: "/uk/docs/titan/recipes/notifications-pipeline"
title: "Конвеєр сповіщень"
description: "Розмежування локальної доставки через канали, воркерів подій сповіщень і надійних вихідних поштових черг."
locale: "uk"
canonicalId: "titan/recipes/notifications-pipeline"
canonicalSha256: "2b04b38af95a3724"
---

# Конвеєр сповіщень {#notifications-pipeline}

Пакет надає кілька шляхів надсилання сповіщень із різними контрактами. Оберіть один із них явно: `NotificationsService.send` може виконувати доставку безпосередньо в коді, що його викликає, воркер подій зберігає записи застосунку та надсилає сигнали, а `titan-mailer` надає окремого надійного воркера вихідної SMTP-черги (outbox). Це не взаємозамінні етапи автоматично зібраного конвеєра.

## Структура {#shape}

| Шлях | Вхідні дані | Виконувана робота |
| --- | --- | --- |
| `NotificationsService.send` | Отримувач `{ id }`, корисне навантаження `{ type, title, message }`, параметри надсилання | Опційні перевірки обмежень частоти, налаштувань і маршрутизатора, публікація в транспорт та виклики локальних каналів |
| `NotificationPublisher` / воркер подій | `NotificationEvent` з адресацією, `category`, `body`, `sourceApp` | Публікація в потік; явний воркер визначає користувачів, зберігає записи та надсилає сигнали |
| Воркер поштової вихідної черги | Непрозорий ідентифікатор надійної доставки | Резервує SQL-запис, надсилає через MailerService, фіксує результат і виконує повторні спроби |

Шаблони потребують явного виклику `TemplateEngine.render`. Воркер подій не встановлює провайдерів SMTP, SMS або push-сповіщень.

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

Шлях через вихідну SMTP-чергу відокремлює доставку від запитів і зберігає атомарність бізнес-стану. Проте прийняття повідомлення SMTP-сервером і фіксація SQL-транзакції все одно не можуть утворювати одну розподілену транзакцію; задокументованою гарантією доставки є принаймні один раз (at-least-once) під час відновлення.

## `AppModule` — продюсер (API-под) {#appmodule--producer-api-pod}

Модуль для прямої доставки всередині застосунку (in-app):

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

Використовуйте точний зареєстрований ідентифікатор каналу `inApp`. Параметр `defaultChannels` оголошується в налаштуваннях, але не використовується методом `send`; передавайте канали під час виклику або надайте маршрутизатор. Якщо потрібні споживачі транспорту, зареєструйте їх явно та перевіряйте підтвердження публікації.

## Сторона продюсера — надсилання сповіщення {#producer-side--emitting-a-notification}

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

Цей виклик очікує завершення шляху надсилання, включно з будь-якими викликами локальних каналів. Перевіряйте повернений статус і результати для кожного каналу; успішно виконаний проміс (resolved promise) ще не означає доставлення отримувачу. Зареєструйте реалізації email, SMS або push перед тим, як обирати відповідні ідентифікатори каналів.

## Под воркера — споживання та доставка {#worker-pod--consuming-and-delivering}

`NotificationsModule.forWorker({ targetResolver, persister, realtimeSignaler, workerOptions })` створює псевдоніми для токенів провайдерів застосунку та реєструє воркера. Він не запускає воркера й не налаштовує транспорт обміну повідомленнями. Хост викликає `start(rawRedis, options?)`; метод `stop()` очікує завершення циклу споживання щонайбільше десять секунд і не скасовує довільну роботу застосунку, яка ще триває.

Воркер очікує записи `NotificationEvent` і виконує запис через переданий `persister` перед тим, як надсилати сигнали клієнтам. Він не рендерить шаблони, не викликає канали email/SMS/push і не застосовує політики налаштувань чи обмеження частоти сервісу-продюсера.

Також існує прогалина під час запуску: воркер створює свій потік і групу споживачів, але не реєструє шаблон потоку в реєстрі активних шаблонів Rotif. Видавець пропускає невідповідні шаблони, а його обгортка ігнорує цей результат. Не розглядайте комбінацію `forWorker` та `NotificationPublisher` як повноцінну конфігурацію доставки на порожньому сервері Redis. Перевіряйте маршрутизацію, групу споживачів, збережений запис і поведінку повторних спроб через звичайний шлях роботи застосунку. Наразі пакет не надає єдиної фабрики модулів, яка б встановлювала весь цей контракт цілком.

## Власний канал — наприклад, електронна пошта SMTP {#a-custom-channel--eg-smtp-email}

Для SMTP використовуйте наявний пакет [titan-mailer](../modules/mailer.mdx). `MailerEmailChannel` із `@omnitron-dev/titan-mailer/notifications` адаптує `MailerService` до реєстру каналів. Для відкладеної надійної доставки використовуйте його `MailDeliveryWorker` разом із вихідною чергою застосунку або `PostgresMailOutbox`.

Класи `AbstractEmailChannel`, `AbstractSMSChannel` та `AbstractPushChannel` у пакеті сповіщень є точками розширення. Опційні peer-залежності бібліотеки не встановлюють провайдерів для SendGrid, SES, Twilio, FCM чи APNS. Власний канал повинен самостійно керувати ініціалізацією свого транспорту, обробкою помилок і завершенням роботи; сама лише реєстрація не забезпечує надійної транзакції з повторними спробами.

## Нотатки щодо міжмодульної взаємодії {#cross-module-wiring-notes}

| Аспект | Фактичний відповідальний |
| --- | --- |
| Перевірки налаштувань та обмежень частоти | Шлях `NotificationsService.send`; порти застосунку у воркері подій потребують власної політики |
| Рендеринг | Сторона виклику звертається до `TemplateEngine`; `send` приймає вже відрендерене корисне навантаження |
| Доставка через канали | Зареєстрований канал викликається в `send`; для відкладеної роботи потрібен окремий споживач або вихідна черга (outbox) |
| Запуск і зупинка воркера | Хост викликає явні методи з клієнтом Redis, що належить стороні виклику |
| Стан працездатності (Health) | Отримайте `NOTIFICATIONS_HEALTH` і явно зареєструйте його в HealthService |
| Топіки життєвого циклу | Опційний `titan-events`; відрізняються від транспортних топіків Rotif |
| Повторні спроби та DLQ | Залежать від транспорту; воркер подій підтверджує проблемні (poison) повідомлення після `maxDeliveries`, а не використовує спільну політику Rotif DLQ |
| Планування | Відкладає публікацію в транспорт; локальні канали в `send` усе одно виконуються негайно |

## Контрольний список для продакшену {#production-checklist}

- Оберіть один контракт повідомлень і простежте продюсера, маршрутизацію, споживача та кінцевий результат.
- Тестуйте на порожньому екземплярі Redis, щоб попередньо зареєстровані шаблони не приховували відсутні налаштування.
- Зареєструйте точні ідентифікатори каналів і необхідні конкретні реалізації.
- Зберігайте політику налаштувань користувача та надійні повторні спроби на тому рівні, який фактично виконує доставку.
- Налаштуйте термін зберігання (retention) для обраного шляху: типові значення воркера подій відрізняються від загальних налаштувань Rotif/DLQ.
- Відстежуйте стани очікування, помилок і прийняття окремо; не вважайте прийняття брокером доставкою до вхідних повідомлень отримувача.
- Зупиніть приймання нових повідомлень і врахуйте незавершену роботу перед закриттям залежностей.

## Дивіться також {#see-also}

- [`titan-notifications`](../modules/notifications.mdx) — повний довідник
- [`titan-events`](../modules/events.mdx) — внутрішньопроцесні події, які генерує продюсер
- [`titan-ratelimit`](../modules/ratelimit.mdx) — альтернативне сховище для обмеження частоти запитів
- [`titan-redis`](../modules/redis.mdx) — основа для роботи транспорту Rotif

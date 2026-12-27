---
sidebar_position: 5
id: "ru/titan/recipes/notifications-pipeline"
slug: "/ru/docs/titan/recipes/notifications-pipeline"
title: "Конвейер уведомлений"
description: "Различайте локальную доставку по каналам, воркеры событий уведомлений и надёжные почтовые очереди (outbox)."
locale: "ru"
canonicalId: "titan/recipes/notifications-pipeline"
canonicalSha256: "2b04b38af95a3724"
---

# Конвейер уведомлений {#notifications-pipeline}

Пакет предоставляет несколько путей отправки уведомлений с разными контрактами. Выбирайте
один из них явно: `NotificationsService.send` может выполнять доставку в вызывающем коде,
воркер событий сохраняет записи приложения и отправляет сигналы, а `titan-mailer`
предоставляет отдельный надёжный воркер очереди исходящей почты (outbox) для SMTP. Это не
взаимозаменяемые этапы автоматически собираемого конвейера.

## Структура {#shape}

| Путь | Входные данные | Выполняемая работа |
| --- | --- | --- |
| `NotificationsService.send` | Получатель `{ id }`, полезная нагрузка `{ type, title, message }`, параметры отправки | Опциональные проверки лимитов, предпочтений и маршрутизатора, публикация в транспорт и локальные вызовы каналов |
| `NotificationPublisher` / воркер событий | `NotificationEvent` с таргетингом, `category`, `body`, `sourceApp` | Публикация в поток; явный воркер разрешает пользователей, сохраняет записи и отправляет сигналы |
| Воркер почтового outbox | Непрозрачный идентификатор надёжной доставки | Захватывает SQL-запись, отправляет через MailerService, фиксирует результат и повторные попытки |

Для шаблонов требуется явный вызов `TemplateEngine.render`. Воркер событий не устанавливает
провайдеров SMTP, SMS или push-уведомлений.

## Архитектура {#architecture}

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

Путь через почтовый outbox для SMTP отделяет доставку от обработки запросов и сохраняет
атомарность бизнес-состояния. Приём со стороны SMTP и коммит в SQL по-прежнему не могут
образовывать единую распределённую транзакцию; задокументированная гарантия доставки при
восстановлении — не менее одного раза (at-least-once).

## `AppModule` — продюсер (под API) {#appmodule--producer-api-pod}

Модуль для прямой доставки внутри приложения (in-app):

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

Используйте точный зарегистрированный идентификатор канала `inApp`. Параметр
`defaultChannels` объявлен в опциях, но не используется в `send`: передавайте каналы при
вызове или предоставьте маршрутизатор. Если требуются потребители транспорта,
зарегистрируйте их явно и проверяйте подтверждения публикации.

## Сторона продюсера — отправка уведомления {#producer-side--emitting-a-notification}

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

Этот вызов ожидает завершения пути отправки, включая любые локальные вызовы каналов.
Проверяйте возвращённый статус и результаты по каждому каналу: успешно завершившийся
промис ещё не означает доставку получателю. Зарегистрируйте реализации email, SMS и push
до выбора соответствующих идентификаторов каналов.

## Под воркера — потребление и доставка {#worker-pod--consuming-and-delivering}

`NotificationsModule.forWorker({ targetResolver, persister, realtimeSignaler,
workerOptions })` создаёт псевдонимы токенов провайдеров приложения и регистрирует воркер.
Он не запускает воркер и не настраивает транспорт сообщений. Хост вызывает
`start(rawRedis, options?)`; `stop()` ожидает завершения цикла потребления не более десяти
секунд и не отменяет произвольные операции приложения, которые всё ещё выполняются.

Воркер ожидает записи `NotificationEvent` и выполняет запись через переданный persister
перед отправкой сигналов клиентам. Он не рендерит шаблоны, не вызывает каналы email, SMS
или push и не применяет политики предпочтений или ограничения скорости (rate-limit)
сервиса-продюсера.

Также при запуске есть пробел: воркер создаёт свой поток и группу потребителей, но не
регистрирует шаблон потока в реестре активных шаблонов Rotif. Публикатор пропускает
несовпавшие шаблоны, а его обёртка игнорирует этот результат. Не рассматривайте связку
`forWorker` и `NotificationPublisher` как готовую конфигурацию доставки на пустом сервере
Redis. Проверяйте маршрутизацию, группу потребителей, сохранение записей и поведение
повторных попыток через обычный путь приложения. В настоящее время пакет не предоставляет
единой фабрики модулей, которая настраивала бы весь этот контракт целиком.

## Пользовательский канал — например, SMTP email {#a-custom-channel--eg-smtp-email}

Для работы с SMTP используйте существующий пакет [titan-mailer](../modules/mailer.mdx).
`MailerEmailChannel` из `@omnitron-dev/titan-mailer/notifications` адаптирует
`MailerService` к реестру каналов. Для отложенной надёжной доставки используйте его
`MailDeliveryWorker` вместе с outbox-реализацией приложения или `PostgresMailOutbox`.

Классы `AbstractEmailChannel`, `AbstractSMSChannel` и `AbstractPushChannel` из пакета
уведомлений служат точками расширения. Опциональные peer-зависимости библиотеки не
устанавливают провайдеры для SendGrid, SES, Twilio, FCM или APNS. Пользовательский канал
должен самостоятельно управлять инициализацией своего транспорта, обработкой ошибок и
завершением работы; одной лишь регистрации недостаточно для обеспечения надёжной
транзакции с повторными попытками.

## Заметки о межмодульном связывании {#cross-module-wiring-notes}

| Аспект | Фактический владелец |
| --- | --- |
| Проверки предпочтений и лимитов | Путь `NotificationsService.send`; портам приложения в воркере событий нужна собственная политика |
| Рендеринг | Вызывающий код обращается к `TemplateEngine`; `send` принимает уже отрендеренную полезную нагрузку |
| Доставка по каналам | Зарегистрированный канал вызывается внутри `send`; для отложенной работы требуется отдельный потребитель или outbox |
| Запуск и остановка воркера | Хост вызывает явные методы, передавая клиент Redis, принадлежащий вызывающему коду |
| Проверка состояния (Health) | Разрешите `NOTIFICATIONS_HEALTH` и явно зарегистрируйте его в HealthService |
| Топики жизненного цикла | Опциональный `titan-events`; отличается от транспортных топиков Rotif |
| Повторные попытки и DLQ | Зависят от транспорта; воркер событий подтверждает «отравленные» сообщения после `maxDeliveries`, а не использует общую политику DLQ Rotif |
| Планирование по времени | Откладывает публикацию в транспорт; локальные каналы в `send` всё равно выполняются немедленно |

## Чек-лист для продакшена {#production-checklist}

- Выберите один контракт сообщений и отследите всю цепочку: продюсер, маршрутизация, потребитель и итоговый результат.
- Проведите тестирование с пустым экземпляром Redis, чтобы ранее зарегистрированные шаблоны не скрывали отсутствующую настройку.
- Зарегистрируйте точные идентификаторы каналов и необходимые конкретные реализации.
- Размещайте политики предпочтений и надёжные повторные попытки на том уровне, который фактически выполняет доставку.
- Настройте срок хранения (retention) для выбранного пути: значения по умолчанию у воркера событий отличаются от общих настроек Rotif/DLQ.
- Отслеживайте ожидающие, неудачные и принятые результаты по отдельности; не путайте приём сообщения брокером с доставкой во входящие получателя.
- Останавливайте приём новых задач и учитывайте незавершённую работу перед закрытием зависимостей.

## Смотрите также {#see-also}

- [`titan-notifications`](../modules/notifications.mdx) — полный справочник
- [`titan-events`](../modules/events.mdx) — внутрипроцессные события, которые отправляет продюсер
- [`titan-ratelimit`](../modules/ratelimit.mdx) — альтернативная реализация ограничения скорости (rate-limit)
- [`titan-redis`](../modules/redis.mdx) — основа для работы транспорта Rotif

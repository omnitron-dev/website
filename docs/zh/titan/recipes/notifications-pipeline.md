---
sidebar_position: 5
id: "zh/titan/recipes/notifications-pipeline"
slug: "/zh/docs/titan/recipes/notifications-pipeline"
title: "通知管道"
description: "区分本地通道投递、通知事件 Worker 与持久化邮件发件箱。"
locale: "zh"
canonicalId: "titan/recipes/notifications-pipeline"
canonicalSha256: "2b04b38af95a3724"
---

# 通知管道 {#notifications-pipeline}

该软件包提供了多条具有不同契约的通知路径。请显式选择其中之一：`NotificationsService.send` 可在调用方内直接完成投递，事件 Worker 负责持久化应用记录并发送信号，而 `titan-mailer` 则提供了独立的持久化 SMTP 发件箱 Worker。它们并非自动组装管道中可互换的阶段。

## 结构形态 {#shape}

| 路径 | 输入 | 执行的工作 |
| --- | --- | --- |
| `NotificationsService.send` | 接收者 `{ id }`、载荷 `{ type, title, message }`、发送选项 | 可选的速率/偏好/路由检查、传输发布以及本地通道调用 |
| `NotificationPublisher` / 事件 Worker | 包含目标定位、`category`、`body`、`sourceApp` 的 `NotificationEvent` | 流发布；显式 Worker 解析用户、持久化记录并发送信号 |
| 邮件发件箱 Worker | 不透明的持久化投递 ID | 认领 SQL 记录，通过 MailerService 发送，记录结果并重试 |

模板需要显式调用 `TemplateEngine.render`。事件 Worker 不会安装 SMTP、SMS 或推送服务提供程序。

## 架构 {#architecture}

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

SMTP 发件箱路径将投递与请求解耦，并保持业务状态的原子性。SMTP 接收与 SQL 提交仍无法构成单个分布式事务；文档约定的投递保证是在恢复机制下实现至少一次（at-least-once）投递。

## `AppModule` — 生产者（API Pod） {#appmodule--producer-api-pod}

用于直接应用内投递的模块：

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

请使用准确注册的通道 ID `inApp`。`defaultChannels` 虽在选项中声明，但不会被 `send` 消费；请在调用时传入通道或提供路由器。如果需要传输消费者，请显式注册它们并验证发布确认。

## 生产者端 — 发送通知 {#producer-side--emitting-a-notification}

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

此操作会等待发送路径完成，包括任何本地通道调用。请检查返回的状态以及每个通道的结果；Promise 已兑现（resolved）并不代表接收者已收到投递。在选择电子邮件/SMS/推送通道 ID 之前，请先注册对应的实现。

## Worker Pod — 消费与投递 {#worker-pod--consuming-and-delivering}

`NotificationsModule.forWorker({ targetResolver, persister, realtimeSignaler, workerOptions })` 会为应用提供程序令牌创建别名并注册该 Worker。它既不会启动 Worker，也不会配置消息传输。宿主需调用 `start(rawRedis, options?)`；`stop()` 最多等待消费循环 10 秒，且不会取消仍在运行的任意应用工作。

该 Worker 期望接收 `NotificationEvent` 记录，并在向客户端发送信号之前通过提供的持久化器写入数据。它不会渲染模板、调用电子邮件/SMS/推送通道，也不会调用生产者服务的偏好设置或速率限制策略。

此外还存在一个启动缺口：该 Worker 会创建其流/消费组，但不会在 Rotif 的活跃模式注册表中注册其流模式。发布器会跳过未匹配的模式，而其包装器会忽略该结果。切勿将 `forWorker` 加上 `NotificationPublisher` 视为在空 Redis 服务器上的完整投递配置。请通过应用的常规路径验证路由、消费组、存储记录以及重试行为。该软件包目前未提供能够建立这整套契约的单一模块工厂。

## 自定义通道 — 例如 SMTP 电子邮件 {#a-custom-channel--eg-smtp-email}

对于 SMTP，请使用现有的 [titan-mailer](../modules/mailer.mdx) 软件包。来自 `@omnitron-dev/titan-mailer/notifications` 的 `MailerEmailChannel` 可将 `MailerService` 适配到通道注册表。对于延迟持久化投递，请配合应用发件箱或 `PostgresMailOutbox` 使用其 `MailDeliveryWorker`。

通知软件包中的 `AbstractEmailChannel`、`AbstractSMSChannel` 和 `AbstractPushChannel` 是扩展点。可选的对等库不会安装 SendGrid、SES、Twilio、FCM 或 APNS 的提供程序。自定义通道必须自行管理其传输初始化、错误处理和关闭；仅注册本身并不提供持久化重试事务。

## 跨模块接线说明 {#cross-module-wiring-notes}

| 关注点 | 实际归属方 |
| --- | --- |
| 偏好设置与速率检查 | `NotificationsService.send` 路径；事件 Worker 应用端口需要各自的策略 |
| 渲染 | 由调用方调用 `TemplateEngine`；`send` 接收已渲染的载荷 |
| 通道投递 | 在 `send` 中调用已注册的通道；延迟工作需要独立的消费者/发件箱 |
| Worker 启停 | 由宿主使用调用方持有的 Redis 客户端显式调用相应方法 |
| 健康检查 | 解析 `NOTIFICATIONS_HEALTH` 并显式将其注册到 HealthService |
| 生命周期主题 | 可选的 `titan-events`；与 Rotif 传输主题相互独立 |
| 重试与 DLQ | 取决于具体传输方式；事件 Worker 会在达到 `maxDeliveries` 后确认毒丸消息，而非共享 Rotif DLQ 策略 |
| 调度 | 仅延迟传输发布；`send` 中的本地通道仍会立即执行 |

## 生产环境检查清单 {#production-checklist}

- 选择单一的消息契约，并端到端追踪生产者、路由、消费者及最终结果。
- 使用空的 Redis 实例进行测试，避免既有模式注册掩盖缺失的配置。
- 注册准确的通道 ID 及所需的具体实现。
- 将偏好策略和持久化重试保留在实际执行投递的层级。
- 为所选路径设置保留策略：事件 Worker 的默认值与常规 Rotif/DLQ 设置不同。
- 分别观测待处理（pending）、失败（failed）和已接收（accepted）结果；不要将代理确认接收等同于送达收件箱。
- 在关闭依赖项之前，先停止准入并妥善处理未完成的工作。

## 另请参阅 {#see-also}

- [`titan-notifications`](../modules/notifications.mdx) — 完整参考文档
- [`titan-events`](../modules/events.mdx) — 生产者触发的进程内事件
- [`titan-ratelimit`](../modules/ratelimit.mdx) — 备选速率限制后端
- [`titan-redis`](../modules/redis.mdx) — Rotif 传输层运行于此

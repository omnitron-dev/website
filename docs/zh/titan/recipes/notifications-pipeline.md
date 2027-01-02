---
sidebar_position: 5
id: "zh/titan/recipes/notifications-pipeline"
slug: "/zh/docs/titan/recipes/notifications-pipeline"
title: "通知流水线"
description: "区分本地通道投递、通知事件工作器与持久化邮件发件箱。"
locale: "zh"
canonicalId: "titan/recipes/notifications-pipeline"
canonicalSha256: "26b65c1f0272e43c"
---

# 通知流水线 {#notifications-pipeline}

该软件包公开了多条具有不同契约的通知路径。请显式选择其中一条：`NotificationsService.send` 可在调用方中直接投递，事件工作器负责持久化并向应用记录发送信号，而 `titan-mailer` 则提供单独的持久化 SMTP 发件箱工作器。它们并非自动组装的流水线中可互换的阶段。

## 形态 {#shape}

| 路径 | 输入 | 执行的工作 |
| --- | --- | --- |
| `NotificationsService.send` | 接收者 `{ id }`、载荷 `{ type, title, message }`、发送选项 | 可选的速率/偏好/路由检查、传输层发布以及本地通道调用 |
| `NotificationPublisher` / 事件工作器 | 包含定向目标、`category`、`body`、`sourceApp` 的 `NotificationEvent` | 流发布；显式工作器负责解析用户、持久化并发送信号 |
| 邮件发件箱工作器 | 不透明的持久化投递 ID | 认领 SQL 记录、通过 MailerService 发送、记录结果并重试 |

模板需要显式调用 `TemplateEngine.render`。事件工作器不会安装 SMTP、SMS 或推送提供程序。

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

SMTP 发件箱路径将投递与请求分离，并保持业务状态的原子性。SMTP 接收确认与 SQL 提交仍无法构成单个分布式事务；文档所描述的投递保证是在恢复机制下实现“至少一次”（at-least-once）。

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

请使用精确的已注册通道 ID `inApp`。当省略 `options.channels` 时，`NotificationsService.send` 会回退到 `defaultChannels`（或在调用时显式传入 `channels` / 提供路由器）。如果需要传输层消费者，请显式注册它们并验证发布确认。

## 生产者端 — 发出通知 {#producer-side--emitting-a-notification}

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

该调用会等待发送路径完成，包括任何本地通道调用。请检查返回的状态以及各通道的结果；Promise 解析成功并不代表接收者已收到通知。在选择邮件/SMS/推送通道 ID 之前，请先注册对应的实现。

## 工作器 Pod — 消费与投递 {#worker-pod--consuming-and-delivering}

`NotificationsModule.forWorker({ targetResolver, persister, realtimeSignaler,
workerOptions })` 会为应用提供者令牌建立别名并注册工作器。它既不会启动工作器，也不会配置消息传输层。宿主需调用 `start(rawRedis, options?)`；`stop()` 最多等待十秒让消费循环结束，且不会取消仍在运行的任意应用任务。

该工作器接收 `NotificationEvent` 记录，并在向客户端发送信号之前通过提供的持久化器进行写入。它不会渲染模板、调用邮件/SMS/推送通道，也不会调用生产者服务的偏好/限流策略。

此外还存在一个启动缺口：工作器会创建其流和消费者组，但不会在 Rotif 的活跃模式注册表中注册其流模式。发布器会跳过未匹配的模式，而其包装器会忽略该结果。切勿在空 Redis 服务器上将 `forWorker` 与 `NotificationPublisher` 视为完整的投递配置。请通过应用的常规路径验证路由、消费者组、已存储记录以及重试行为。该软件包目前未提供能够建立这一完整契约的单一模块工厂。

## 自定义通道 — 例如 SMTP 邮件 {#a-custom-channel--eg-smtp-email}

对于 SMTP，请使用现有的 [titan-mailer](../modules/mailer.mdx) 软件包。来自 `@omnitron-dev/titan-mailer/notifications` 的 `MailerEmailChannel` 可将 `MailerService` 适配到通道注册表。如需延迟持久化投递，请将 `MailDeliveryWorker` 与应用发件箱或 `PostgresMailOutbox` 配合使用。

通知软件包中的 `AbstractEmailChannel`、`AbstractSMSChannel` 和 `AbstractPushChannel` 均为扩展点。可选的库对等依赖不会安装 SendGrid、SES、Twilio、FCM 或 APNS 的提供程序。自定义通道必须自行管理其传输层初始化、错误处理和关闭；仅注册通道并不会提供持久化重试事务。

## 跨模块接线说明 {#cross-module-wiring-notes}

| 关注点 | 实际归属 |
| --- | --- |
| 偏好与速率检查 | `NotificationsService.send` 路径；事件工作器应用端口需要自行实现策略 |
| 渲染 | 调用方调用 `TemplateEngine`；`send` 接收已渲染的载荷 |
| 通道投递 | 在 `send` 中调用已注册的通道；延迟任务需要单独的消费者/发件箱 |
| 工作器启停 | 宿主使用调用方持有的 Redis 客户端显式调用相应方法 |
| 健康检查 | 解析 `NOTIFICATIONS_HEALTH` 并将其显式注册到 HealthService |
| 生命周期主题 | 可选的 `titan-events`；与 Rotif 传输层主题相互独立 |
| 重试与 DLQ | 取决于具体传输层；事件工作器在达到 `maxDeliveries` 后直接确认毒丸消息，而非共享 Rotif DLQ 策略 |
| 调度 | `RotifTransport` 通过 `scheduledDelivery` 延迟完整分发（包括本地通道）；不支持 `scheduledDelivery` 的传输层在配置了本地通道时会拒绝未来的定时发送 |

## 生产环境检查清单 {#production-checklist}

- 选定一种消息契约，并追踪生产者、路由、消费者及最终结果。
- 使用空的 Redis 实例进行测试，避免预先存在的模式注册掩盖缺失的配置。
- 注册精确的通道 ID 以及所需的具体实现。
- 将偏好策略和持久化重试保留在实际执行投递的那一层。
- 为所选路径设置保留策略：事件工作器的默认值与通用的 Rotif/DLQ 设置不同。
- 分别观测待处理、失败和已接收的结果；不要将代理确认视为已投递至收件箱。
- 在关闭依赖项之前，先停止接收新任务并处理完未完成的工作。

## 另请参阅 {#see-also}

- [`titan-notifications`](../modules/notifications.mdx) — 完整参考
- [`titan-events`](../modules/events.mdx) — 生产者发出的进程内事件
- [`titan-ratelimit`](../modules/ratelimit.mdx) — 备选限流后端
- [`titan-redis`](../modules/redis.mdx) — Rotif 传输层基于此运行

---
sidebar_position: 5
id: "zh-tw/titan/recipes/notifications-pipeline"
slug: "/zh-tw/docs/titan/recipes/notifications-pipeline"
title: "通知管線"
description: "區分本機通道傳遞、通知事件工作程式與持久性郵件寄件匣。"
locale: "zh-tw"
canonicalId: "titan/recipes/notifications-pipeline"
canonicalSha256: "2b04b38af95a3724"
---

# 通知管線 {#notifications-pipeline}

此套件公開了數條具有不同合約的通知路徑。請明確選擇其中一條：`NotificationsService.send` 可於呼叫端中直接傳遞，事件工作程式負責持久化應用程式紀錄並發送訊號，而 `titan-mailer` 則提供獨立的持久性 SMTP 寄件匣工作程式。它們並非可互換的自動組裝管線階段。

## 結構概觀 {#shape}

| 路徑 | 輸入 | 執行的工作 |
| --- | --- | --- |
| `NotificationsService.send` | 收件者 `{ id }`、酬載 `{ type, title, message }`、傳送選項 | 選用的速率／偏好設定／路由器檢查、傳輸發佈與本機通道呼叫 |
| `NotificationPublisher`／事件工作程式 | 包含目標對象、`category`、`body`、`sourceApp` 的 `NotificationEvent` | 串流發佈；明確的工作程式會解析使用者、進行持久化並發送訊號 |
| 郵件寄件匣工作程式 | 不透明的持久性傳遞 ID | 認領 SQL 紀錄、透過 MailerService 傳送、記錄結果並重試 |

範本需要明確呼叫 `TemplateEngine.render`。事件工作程式不會安裝 SMTP、SMS 或推播提供者。

## 架構 {#architecture}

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

SMTP 寄件匣路徑將傳遞與請求分離，並保留業務狀態的原子性。SMTP 接收與 SQL 提交仍然無法構成單一分散式交易；文件記載的傳遞保證是在復原機制下至少傳遞一次（at least once）。

## `AppModule` — 生產者（API Pod） {#appmodule--producer-api-pod}

用於直接應用程式內傳遞的模組：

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

請使用確切的已註冊通道 ID `inApp`。選項中雖宣告了 `defaultChannels`，但 `send` 並不會讀取它；請在呼叫時傳入通道或提供路由器。若需要傳輸消費者，請明確註冊它們並驗證發佈確認（acknowledgements）。

## 生產者端 — 發出通知 {#producer-side--emitting-a-notification}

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

這會等待傳送路徑完成，包含任何本機通道呼叫。請檢查回傳的狀態與各通道的執行結果；已解析的 Promise 並不代表已送達收件者。在選擇電子郵件／SMS／推播通道 ID 之前，請先註冊對應的實作。

## 工作程式 Pod — 消費與傳遞 {#worker-pod--consuming-and-delivering}

`NotificationsModule.forWorker({ targetResolver, persister, realtimeSignaler, workerOptions })` 會為應用程式提供者權杖（token）建立別名並註冊工作程式。它既不會啟動工作程式，也不會設定訊息傳遞傳輸。主機端需呼叫 `start(rawRedis, options?)`；`stop()` 最多會等待消費迴圈十秒鐘，且不會取消仍在執行的任意應用程式工作。

工作程式預期接收 `NotificationEvent` 紀錄，並在向用戶端發送訊號前透過提供的 persister 寫入資料。它不會轉譯範本、呼叫電子郵件／SMS／推播通道，也不會叫用生產者服務的偏好設定／速率限制原則。

此外還存在一個啟動落差：工作程式會建立自己的串流／群組，但不會將其串流模式註冊到 Rotif 的作用中模式登錄檔（active-pattern registry）。發佈者會略過未相符的模式，而其包裝函式會忽略該結果。請勿將 `forWorker` 加上 `NotificationPublisher` 視為在空白 Redis 伺服器上的完整傳遞設定。請透過應用程式的常規路徑驗證路由、消費者群組、已儲存紀錄及重試行為。此套件目前並未提供能一次建立完整合約的單一模組工廠。

## 自訂通道 — 例如 SMTP 電子郵件 {#a-custom-channel--eg-smtp-email}

對於 SMTP，請使用現有的 [titan-mailer](../modules/mailer.mdx) 套件。來自 `@omnitron-dev/titan-mailer/notifications` 的 `MailerEmailChannel` 會將 `MailerService` 配接至通道登錄檔。若需延遲的持久性傳遞，請將其 `MailDeliveryWorker` 與應用程式寄件匣或 `PostgresMailOutbox` 搭配使用。

通知套件中的 `AbstractEmailChannel`、`AbstractSMSChannel` 與 `AbstractPushChannel` 為擴充點。選用的同級函式庫（peer）不會為 SendGrid、SES、Twilio、FCM 或 APNS 安裝提供者。自訂通道必須自行負責其傳輸初始化、錯誤處理與關閉流程；僅進行註冊並不會提供持久性的重試交易。

## 跨模組接線注意事項 {#cross-module-wiring-notes}

| 關注點 | 實際擁有者 |
| --- | --- |
| 偏好設定與速率檢查 | `NotificationsService.send` 路徑；事件工作程式應用程式連接埠需要各自實作原則 |
| 轉譯 | 呼叫端叫用 `TemplateEngine`；`send` 接收已轉譯的酬載 |
| 通道傳遞 | 在 `send` 中呼叫已註冊的通道；延遲工作需要獨立的消費者／寄件匣 |
| 工作程式啟動／停止 | 主機端使用呼叫端擁有的 Redis 用戶端呼叫明確的方法 |
| 健康檢查 | 解析 `NOTIFICATIONS_HEALTH` 並明確將其註冊至 HealthService |
| 生命週期主題 | 選用的 `titan-events`；與 Rotif 傳輸主題不同 |
| 重試與 DLQ | 依傳輸而異；事件工作程式會在達到 `maxDeliveries` 後確認毒藥訊息（poison messages），而非共用 Rotif DLQ 原則 |
| 排程 | 延遲傳輸發佈；`send` 中的本機通道仍會立即執行 |

## 正式環境檢查清單 {#production-checklist}

- 選擇單一訊息合約，並追蹤生產者、路由、消費者與最終結果。
- 使用空白的 Redis 執行個體進行測試，以免預先存在的模式註冊掩蓋遺漏的設定。
- 註冊確切的通道 ID 以及所需的具體實作。
- 將偏好設定原則與持久性重試保留在實際執行傳遞的層級。
- 為所選路徑設定保留原則：事件工作程式的預設值與一般 Rotif／DLQ 設定不同。
- 分別觀測待處理、失敗與已接受的結果；勿將中介器（broker）接收等同於送達收件匣。
- 在關閉相依項目之前，先停止接收新請求並妥善處理尚未完成的工作。

## 延伸閱讀 {#see-also}

- [`titan-notifications`](../modules/notifications.mdx) — 完整參考文件
- [`titan-events`](../modules/events.mdx) — 生產者發出的同處理程序事件
- [`titan-ratelimit`](../modules/ratelimit.mdx) — 替代速率限制後端支援
- [`titan-redis`](../modules/redis.mdx) — Rotif 傳輸所依賴的基礎

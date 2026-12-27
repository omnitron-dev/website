---
sidebar_position: 4
id: "zh-tw/titan/application/health"
slug: "/zh-tw/docs/titan/application/health"
title: "健康狀態"
description: "存活性、就緒性與基於指標的彙總。"
locale: "zh-tw"
canonicalId: "titan/application/health"
canonicalSha256: "c5d16fd9d6df0f12"
---

# 健康狀態 {#health}

Titan 應用程式會回報三個獨立的訊號：

| 訊號                    | 回答的問題                                       | 失敗時的含義                     |
| ----------------------- | ------------------------------------------------ | -------------------------------- |
| **存活性（Liveness）**  | 行程是否存活且可回應？                           | 重新啟動我                       |
| **就緒性（Readiness）** | 負載平衡器現在應該將流量導向我嗎？               | 將我移出輪詢，但保持執行         |
| **健康狀態（Healthy）** | 我所依賴的每項相依服務目前是否都正常運作？       | 進行調查；服務可能處於降級狀態   |

核心會直接公開一個彙總結果：`app.health()` 會回傳結合每個已註冊模組健康狀態的 `IHealthStatus`，而 `app.checkHealth(moduleName)` 則會回傳單一模組的狀態。更豐富的指標註冊與 HTTP 探針功能則由 [`titan-health`](../modules/health) 生態系模組提供。

## 從應用程式內部讀取健康狀態 {#reading-health-from-inside-the-app}

`titan-health` 提供了一個 `HealthService`，並會向應用程式註冊指標。在您需要讀取彙總健康狀態的位置注入它：

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { HEALTH_SERVICE_TOKEN, type HealthService }
  from '@omnitron-dev/titan-health';

@Service({ name: 'Admin' })
class AdminService {
  constructor(@Inject(HEALTH_SERVICE_TOKEN) private readonly health: HealthService) {}

  @Public()
  async status() {
    return this.health.check();
  }
}
```

回傳值的確切結構與 Token 名稱定義在 `titan-health` 套件中——請查閱其原始碼以取得標準 API。

## 指標 {#indicators}

*指標（indicator）* 用於回答「這個相依服務是否健康？」。彙總器會從已註冊的來源收集指標，並以「最差狀態優先」規則進行合併：

| 組成情況                          | 結果        |
| --------------------------------- | ----------- |
| 全部為 `healthy`                  | `healthy`   |
| 任一為 `degraded`，無 `unhealthy` | `degraded`  |
| 任一為 `unhealthy`                | `unhealthy` |

`degraded` 會回報警告；`unhealthy` 會回報檢查失敗。就緒性決定應用程式是否能服務特定的工作負載。營運上的失敗絕不能僅因為其他檢查通過就變成警告，而當就緒性允許流量進入時，警告也必須保持可見。

## 新增指標 {#adding-an-indicator}

指標介面與註冊輔助工具位於 `titan-health` 中。通常如下實作：

```typescript
import { Injectable } from '@omnitron-dev/titan';
import type { IHealthIndicator } from '@omnitron-dev/titan-health';

@Injectable()
export class StripeHealth implements IHealthIndicator {
  // Required. `registerIndicator` throws BadRequest without it —
  // it is also the key the indicator is reported under.
  readonly name = 'stripe';

  constructor(private readonly stripe: Stripe) {}

  async check() {
    try {
      await this.stripe.balance.retrieve();
      return { status: 'healthy' as const };
    } catch (e) {
      return {
        status:  'degraded' as const,
        details: { error: String(e) },
      };
    }
  }
}
```

接著將其註冊。有兩種方式，且它們並不相等：

```typescript
// 1. Module options — the module does `new IndicatorClass()` itself.
HealthModule.forRoot({ indicators: [ClockSkewHealth] });

// 2. Through DI, for an indicator that HAS dependencies.
@Inject(HEALTH_SERVICE_TOKEN) private readonly health: IHealthService;
// …then, once your own dependencies are resolved:
this.health.registerIndicator(this.stripeHealth);
```

`indicators` 陣列會以**無引數**的方式建構（`new IndicatorClass()`），因此以該方式註冊的 `StripeHealth` 會得到 `stripe === undefined`，並在首次檢查時失敗，而非在註冊時失敗。請將此方式用於不需要任何相依項目的指標；至於其他指標，請從 DI 解析後傳入其實例。

## 存活性 vs 就緒性 {#liveness-vs-readiness}

核心刻意將這兩者分開。以下兩種情境說明了區分它們的重要性：

- **啟動緩慢** — 您的應用程式已存活（liveness ✓），但仍在預熱快取並連線至相依服務（readiness ✗）。編排器應讓行程保持執行，但先不要導向流量。
- **暫時性相依服務失敗** — 您的應用程式已存活（liveness ✓）且可以提供快取回應（readiness ✓），但 Stripe 無法連線（healthy ✗）。編排器應維持流量導向；監控系統則應觸發警報。

如果您將這些訊號合併為單一訊號，當相依服務發生短暫異常時，編排器就會重新啟動您的應用程式（把好事變成壞事）。

## 開發期間的資料來源 {#data-origin-during-development}

工作樹執行與已安裝的不可變釋出版本會提供不同的來源證據。正在執行的行程或成功的健康探針，並不能證明資料來自已驗證的構件。請將資料來源與資料庫、傳輸層及 Worker 可用性分開回報。

請明確定義應用程式的就緒性策略。需要已驗證產生者的工作負載，預設應拒絕缺少來源證據的情況。本地開發堆疊可以明確允許營運就緒，同時保留來源警告。該選擇絕不能變更已持久化的來源記錄、重新標記舊記錄，或將未經驗證的觀測資料納入需要已驗證資料的取用端。切勿僅根據專案名稱或缺少的環境變數就推斷此例外。

在每個配接器中保留檢查嚴重性：警告在行程健康狀態、CLI 與 Console 中仍應維持為警告；任何實際失敗的相依服務仍應維持為失敗。請記錄操作員目前可使用哪些功能、缺少哪些證據，以及需要什麼條件才能消除警告。請透過實際的設定載入器與共用的行程健康配接器來測試這兩種策略。

## 探針路由 {#probe-routes}

當載入具備 HTTP 探針支援的 `titan-health` 時，它會公開對應這三個訊號的路由（通常為 `/healthz`、`/readyz`，外加一個詳細的 JSON 變體）。確切的路徑名稱與狀態碼會依專案設定而異——請查閱 `titan-health`。

以 Kubernetes 為例：

```yaml
livenessProbe:
  httpGet: { path: /healthz, port: 3000 }
  initialDelaySeconds: 5
  periodSeconds: 10

readinessProbe:
  httpGet: { path: /readyz, port: 3000 }
  initialDelaySeconds: 0
  periodSeconds: 3
```

## 不健康時的程式化關閉 {#programmatic-shutdown-on-unhealthy}

```typescript
const status = await app.health();   // aggregate IHealthStatus
if (status.status === 'unhealthy' && status.modules?.['database']?.status === 'unhealthy') {
  void app.stop();   // graceful stop; supervisor restarts the process
}
```

`app.health()` 會回傳彙總的 `IHealthStatus`（`{ status, message?, modules?, details? }`）；`app.checkHealth(name)` 則會回傳單一模組的狀態。請注意，`HealthCheck`（`'health:check'`）是核心不會自行發出的保留事件——請透過呼叫 `app.health()`（例如從就緒探針或定時器呼叫）來驅動健康檢查，而非訂閱該事件。這種模式相當少見——通常您會希望由就緒探針透明地處理這件事——但在需要時仍可使用。

## 反模式 {#anti-patterns}

- **在指標中執行繁重工作。** 指標會被頻繁呼叫（就緒探針每隔幾秒就會呼叫一次）。它們應該是低成本的 Ping，而不是完整的整合測試。
- **將每個相依服務都視為關鍵項目。** 大多數相依服務應採取降級，而非失敗。快取無法使用並不代表您無法處理請求；這只代表處理請求的速度變慢。
- **忽略存活性。** 一個已經發生死結但仍持續回應存活性檢查的行程將不會被重新啟動。存活性檢查應涵蓋足夠的請求路徑，以偵測卡住的事件迴圈。

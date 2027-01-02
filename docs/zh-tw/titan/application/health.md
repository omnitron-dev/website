---
sidebar_position: 4
id: "zh-tw/titan/application/health"
slug: "/zh-tw/docs/titan/application/health"
title: "健康狀態"
description: "存活狀態、就緒狀態與基於指標的彙總。"
locale: "zh-tw"
canonicalId: "titan/application/health"
canonicalSha256: "9c70ad52ba92683a"
---

# 健康狀態 {#health}

Titan 應用程式會回報三個獨立的訊號：

| 訊號 | 所回答的問題 | 失敗代表 |
| ---- | ------------ | -------- |
| **Liveness（存活狀態）** | 處理程序是否存活且能回應？ | 重新啟動我 |
| **Readiness（就緒狀態）** | 負載平衡器現在是否應該將流量導向我？ | 將我移出輪替清單，但保持執行 |
| **Healthy（健康狀態）** | 我所依賴的每項相依服務目前是否都正常運作？ | 進行調查；服務可能已降級 |

核心會直接公開彙總結果：`app.health()` 會回傳結合每個已註冊模組健康狀態的 `IHealthStatus`，而 `app.checkHealth(moduleName)` 則會回傳單一模組的狀態。更豐富的指標註冊與 HTTP 探測功能來自 [`titan-health`](../modules/health) 生態系統模組。

## 從應用程式內部讀取健康狀態 {#reading-health-from-inside-the-app}

`titan-health` 提供了 `HealthService`，並會向應用程式註冊指標。在需要讀取彙總健康狀態的地方注入它：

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

回傳值的確切結構與權杖名稱位於 `titan-health` 套件中——請參閱其原始碼以取得標準 API。

## 指標 {#indicators}

*指標*（indicator）用來回答「此相依項目是否健康？」。彙總器會從已註冊的來源收集指標，並以「最差狀態優先（worst-status-wins）」規則進行合併：

| 組成情況 | 結果 |
| -------- | ---- |
| 全部為 `healthy` | `healthy` |
| 任一為 `degraded`，且無 `unhealthy` | `degraded` |
| 任一為 `unhealthy` | `unhealthy` |

`degraded` 會回報警告；`unhealthy` 會回報檢查失敗。就緒狀態決定應用程式是否能處理特定工作負載。營運上的失敗絕不能僅因為其他檢查通過而降為警告；而當就緒狀態允許接收流量時，警告也必須保持可見。

## 新增指標 {#adding-an-indicator}

指標介面與註冊輔助函式位於 `titan-health` 中。通常做法如下：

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

接著註冊它。有兩種途徑，且兩者並不相等：

```typescript
// 1. Module options — the module does `new IndicatorClass()` itself.
HealthModule.forRoot({ indicators: [ClockSkewHealth] });

// 2. Through DI, for an indicator that HAS dependencies.
@Inject(HEALTH_SERVICE_TOKEN) private readonly health: IHealthService;
// …then, once your own dependencies are resolved:
this.health.registerIndicator(this.stripeHealth);
```

`indicators` 陣列會以**無引數**的方式建構（`new IndicatorClass()`），因此以此方式註冊的 `StripeHealth` 會取得 `stripe === undefined`，並在第一次檢查時失敗，而非在註冊時失敗。此寫法僅適用於不需要任何相依項目的指標；其他指標請從 DI 解析後再傳入執行個體。

## 存活狀態與就緒狀態 {#liveness-vs-readiness}

核心刻意將這兩者分開。以下兩個情境能說明區分它們的重要性：

- **啟動緩慢** — 你的應用程式已經存活（存活狀態 ✓），但仍在預熱快取與連線至相依服務（就緒狀態 ✗）。編排器（orchestrator）應讓處理程序繼續執行，但暫時不要傳送流量。
- **暫時性相依服務失敗** — 你的應用程式已經存活（存活狀態 ✓）且可以提供快取回應（就緒狀態 ✓），但 Stripe 發生故障（健康狀態 ✗）。編排器應保持流量暢通；監控系統則應觸發警報。

如果你將這兩者合併成單一訊號，當相依服務短暫異常時，編排器就會重新啟動你的應用程式（把好事變成壞事）。

## 開發期間的資料來源 {#data-origin-during-development}

工作樹執行（working-tree execution）與已安裝的不可變版本（immutable release）會提供不同的來源證據。執行中的處理程序或成功的健康探測，並不能證明資料來自經過驗證的成品（artifact）。請將來源狀態與資料庫、傳輸層及工作執行緒（worker）的可用性分開回報。

請明確定義應用程式的就緒狀態原則。需要已驗證生產者（verified producer）的工作負載，預設應拒絕缺少來源證據的情況。本機開發堆疊（stack）可以明確允許營運就緒，同時保留來源警告。此選擇不得變更已保存的來源出處（provenance）、不得重新標記舊記錄，也不得將未經驗證的觀測資料送入需要已驗證資料的取用端。切勿僅憑專案名稱或缺少環境變數就推斷適用此例外。

在每個配接器（adapter）中保留檢查嚴重性：警告在處理程序健康狀態、CLI 與 Console 中仍應維持為警告；任何實際失敗的相依項目仍應維持為失敗。請記錄操作員目前可以使用的功能、缺少哪些證據，以及滿足何種條件即可消除該警告。請透過實際的組態載入器與共用的處理程序健康配接器測試這兩種原則。

## 探測路由 {#probe-routes}

`@omnitron-dev/titan-health` 本身**不會**掛載 HTTP `/healthz` 或 `/readyz` 路由——它公開的是 `Health@1.0.0` Netron RPC 服務（`live()`、`ready()`、`check()` 等）。Netron 的 HTTP 傳輸層則會另外公開內建的 `GET /health` 端點。若要在 `/healthz` 與 `/readyz` 公開 Kubernetes HTTP 探測，請掛載由主機端擁有的 HTTP 路由，委派給 `HealthService`（`healthService.live()` 與 `healthService.ready()`）並將狀態對應為 HTTP `200` / `503`。

Kubernetes 範例（在主機端公開這些路由之後）：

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

## 不健康時以程式化方式關閉 {#programmatic-shutdown-on-unhealthy}

```typescript
const status = await app.health();   // aggregate IHealthStatus
if (status.status === 'unhealthy' && status.modules?.['database']?.status === 'unhealthy') {
  void app.stop();   // graceful stop; supervisor restarts the process
}
```

`app.health()` 會回傳彙總的 `IHealthStatus`（`{ status, message?, modules?, details? }`）；`app.checkHealth(name)` 則會回傳單一模組的狀態。請注意，`HealthCheck`（`'health:check'`）是一個保留事件，核心不會自行發出——請透過呼叫 `app.health()`（例如從就緒探測或定時器）來驅動健康檢查，而不是訂閱該事件。這種模式較少見——通常你會希望由就緒探測透明地處理——但在需要時仍可使用。

## 反模式 {#anti-patterns}

- **在指標中執行繁重工作。** 指標會被頻繁呼叫（就緒探測每隔幾秒就會執行一次）。它們應該是低成本的 ping 檢查，而不是完整的整合測試。
- **將每個相依服務都視為關鍵依賴。** 大多數相依服務應該降級處理，而非直接失敗。快取故障並不代表無法處理請求，而是代表處理速度會變慢。
- **忽略存活狀態檢查。** 如果處理程序已經死結，卻仍持續回應存活探測，系統就不會重新啟動它。存活狀態檢查應涵蓋足夠的請求路徑，以偵測停滯的事件迴圈。

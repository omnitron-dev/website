---
sidebar_position: 1
id: "zh-tw/titan/application/index"
slug: "/zh-tw/docs/titan/application"
title: "應用程式"
description: "Titan 應用程式核心——它掌管什麼、公開什麼，以及如何使用。"
locale: "zh-tw"
canonicalId: "titan/application/index"
canonicalSha256: "6248245b1035aa24"
---

# 應用程式 {#application}

`Application` 物件是執行時期核心。它掌管容器、生命週期、模組登錄表與事件匯流排。每個 Titan 程序都只會有一個實例。

## 公開介面 {#public-surface}

```typescript
import {
  Application,
  createApp,
  createAndStartApp,
  startApp,
  ApplicationToken,
  type IApplication,
  type IApplicationOptions,
} from '@omnitron-dev/titan';
```

| 符號                    | 用途                                                     |
| ----------------------- | -------------------------------------------------------- |
| `Application`           | 協調器類別                                               |
| `Application.create()`  | 靜態**非同步**工廠函式；註冊模組與核心模組，並回傳已設定（尚未啟動）的應用程式 |
| `createApp`             | 同步 `new Application(options)` —— 僅封裝建構函式；**不會**註冊模組或核心模組（這些會在呼叫 `start()` 時延遲執行） |
| `createAndStartApp()`   | 單次呼叫啟動流程：`createApp` + 對每個模組執行 `app.use(...)` + `app.start()` |
| `startApp`              | 同步 `createApp` + `await app.start()`                  |
| `IApplication`          | 公開介面                                                 |
| `IApplicationOptions`   | 建構函式選項                                             |
| `ApplicationToken`      | 用於將應用程式注入至提供者的 DI 權杖                     |

## 最小化應用程式 {#the-minimal-app}

```typescript
import { Application, Module, Injectable, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';

@Injectable()
@Service({ name: 'Calculator' })
class CalculatorService {
  @Public()
  add(a: number, b: number): number {
    return a + b;
  }
}

@Module({
  providers: [CalculatorService],
})
class AppModule {}

const app = await Application.create({ modules: [AppModule] });
await app.start();
```

依序會發生三件事：

1. `Application.create` 會建立容器、註冊 `AppModule`，並解析 `CalculatorService`（預設為單例作用域）。
2. `app.start()` 會為每個提供者執行生命週期階段。
3. 應用程式進入**執行中**狀態。對 `CalculatorService.add` 的呼叫會透過容器進行派發。

> **網路傳輸不包含在核心中。** Titan 的核心本身不會繫結 HTTP/WebSocket/TCP/Unix 傳輸協定。Netron 傳輸層是透過專屬模組（或透過您自行建立 `Netron` 並註冊傳輸協定的提供者設定）進行接線的。有關傳輸繫結模式，請參閱 [Netron RPC](../netron.md)。

## `Application.create` —— 兩種多載 {#applicationcreate--two-overloads}

```typescript
// Form 1: module-first.
static create(module: ModuleInput, options?: IApplicationOptions): Promise<Application>;

// Form 2: options-only (matches the canonical README example).
static create(options?: CreateOptions): Promise<Application>;
```

`CreateOptions` 擴充了 `IApplicationOptions` 並加入模組接線設定：

```typescript
const app = await Application.create({
  // From IApplicationOptions
  name:    'my-api',
  version: '2.3.1',
  container: undefined,
  config:    undefined,
  debug:     false,
  logging:   { level: 'info' },
  gracefulShutdownTimeout: 30_000,
  processHandlers:         true,
  disableGracefulShutdown: false,
  disableCoreModules:      false,

  // Module wiring
  modules:    [AppModule],
  imports:    [],            // module tokens to import without registering classes
  providers:  [],            // [token, providerDef][] tuples for root-level providers

  // Auto-discovery (off by default)
  autoDiscovery: false,
  scanPaths:     ['./modules', './src/modules'],
  excludePaths:  [],
});
```

所有欄位皆為選填。框架會採用合理的預設值——無參數呼叫即可回傳一個可使用（雖然為空）的應用程式。

## 核心模組 {#core-modules}

當 `disableCoreModules` 為 `false`（預設值）時，框架會自動載入三個核心服務：

- `ConfigModule` —— 支援檔案、環境變數、物件與命令列參數（argv）來源的強型別組態。請參閱[組態管理](../configuration/overview.md)。
- `LoggerModule` —— 基於 pino 的結構化日誌記錄。請參閱[日誌記錄](../logging/overview.md)。
- `Netron`（`NETRON_TOKEN`）—— 根據 `config.netron` 設定的單例 Netron RPC 實例。請參閱 [Netron RPC](../netron.md)。

如果您自行提供組態、日誌記錄器與 Netron 繫結，請傳入 `disableCoreModules: true`。

## 作為 DI 參與者的應用程式 {#the-application-as-a-di-participant}

應用程式會使用 `ApplicationToken` 將自身註冊至容器中。在需要存取其公開 API 的地方注入它：

```typescript
import { ApplicationToken, type IApplication, Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';

@Service({ name: 'AdminService' })
export class AdminService {
  constructor(@Inject(ApplicationToken) private readonly app: IApplication) {}

  @Public()
  state() { return this.app.state; }

  @Public()
  uptime() { return this.app.uptime; }
}
```

大多數服務不應直接依賴 `IApplication`，而是應該依賴您所需的特定服務（例如 `LoggerService`、`ConfigService`）。只有在需要核心本身的功能（如生命週期控制、事件訂閱、執行時期指標）時，才使用 `ApplicationToken`。

## 核心公開的功能 {#what-the-kernel-exposes}

請閱讀各功能的專屬參考頁面：

| 功能         | 頁面                        |
| ------------ | --------------------------- |
| 啟動引導     | [啟動引導](./bootstrap.md)  |
| 生命週期掛鉤 | [生命週期](./lifecycle.md)  |
| 優雅關閉     | [關閉程序](./shutdown.md)   |
| 健康狀態     | [健康檢查](./health.md)     |
| 事件         | [事件系統](./events.md)     |

## 慣例與規範 {#conventions}

- **每個程序一個 Application。** 雖然技術上支援在同一個程序中執行第二次 `Application.create()`，但很少有實際用途——容器、生命週期與 Netron 登錄表皆屬於程序層級作用域。
- **頂層 `await`。** `Application.create` 與 `start` 皆為非同步函式。請務必在頂層使用 `await` 等待它們完成。
- **不要捕捉所有錯誤。** `start()` 發生失敗時應該讓程序直接中止並崩潰，交由監管程式（Omnitron 協調器、systemd、K8s）重新啟動它。若捕捉錯誤並繼續執行，會導致處於半初始化狀態的程序持續運作——這正是 Titan 在設計上極力避免的狀態。

→ 參考資料：[Omnitron 應用程式](../../omnitron/overview.md)

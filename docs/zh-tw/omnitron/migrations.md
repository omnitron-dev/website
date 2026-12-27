---
id: "zh-tw/omnitron/migrations"
slug: "/zh-tw/docs/omnitron/migrations"
title: "資料庫遷移"
description: "透過共用的 Omnitron API 與 CLI 定義、檢查及執行資料庫遷移。"
locale: "zh-tw"
canonicalId: "omnitron/migrations"
canonicalSha256: "79d565c4817b41f0"
---

# 資料庫遷移 {#database-migrations}

使用 `@omnitron-dev/omnitron/migration` 進行遷移定義、執行與檢查。`omnitron migrate` 也使用相同的 API。應用程式不需要額外的 Kysera 相依套件或第二個遷移 CLI。

## 從單一設定開始 {#start-with-one-configuration}

安裝 Omnitron 與您的應用程式所使用的驅動程式。此 PostgreSQL 範例透過精簡的介面卡借用連線集區；它不會初始化 Titan DI 或啟動背景服務。

```typescript title="omnitron.migrations.ts"
import { Pool } from 'pg';
import {
  defineMigrationConfig, defineSqlMigration, createPostgresMigrationDatabase,
} from '@omnitron-dev/omnitron/migration';
import { describeError } from '@omnitron-dev/omnitron/diagnostics';

export default defineMigrationConfig({
  name: 'application',
  migrations: [
    defineSqlMigration('001_widgets',
      'CREATE TABLE widgets (id integer PRIMARY KEY, label text NOT NULL)',
      'DROP TABLE widgets'),
  ],
  async connect() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1,
      connectionTimeoutMillis: 5_000 });
    pool.on('error', error => console.error(describeError(error)));
    const db = createPostgresMigrationDatabase(pool);
    return { db, close: async () => { try { await db.destroy(); } finally { await pool.end(); } } };
  },
});
```

```bash
omnitron migrate status
omnitron migrate up --dry-run
omnitron migrate up
omnitron --json migrate verify
omnitron migrate down --steps 1
```

`--config path/to/config.ts` 可選取其他設定檔。預設命令為 `status`；檢查作業永遠不會套用遷移。`--daemon` 會明確選取背景服務的登錄表與資料庫，且無法與 `--config` 並用。`--to NAME` 會套用包含該名稱在內的前綴；`--steps N` 僅適用於 `down`。無效或相互衝突的引數會在開啟資料庫前失敗。

`verify` 在偵測到定義變更、檔案遺失**或未知的檢查碼**時會以結束代碼 2 退出。成功的操作會以 0 退出；其他失敗則使用非零結束代碼，並包含原因與復原指引。JSON 輸出遵循標準的 Omnitron `{ ok, data }` / `{ ok: false, error, diagnostic }` 合約。

直接透過 CLI 寫入遷移需要獨立生命週期權限。在已註冊的控制器上，請使用[後端結構描述計畫](./cli.md#backend-replacement)來進行背景服務的結構描述變更。對於提供套件遷移指令碼的獨立生態系統，`omnitron infra migrate --dry-run` 會依相依性順序列出解析後的套件。

## 保證與限制 {#guarantees-and-limits}

| 機制 | 行為 |
| --- | --- |
| 執行 | Kysera 擁有單一引擎，包含 CLI 與 Titan 相容性 API |
| PostgreSQL 鎖定 | 由單一釘選的連線持有諮詢鎖並執行遷移；單一連線集區即可運作 |
| 預設不可分割性 | 每個遷移主體、歷史記錄列與檢查碼會一同認可 |
| 批次不可分割性 | `transactionMode: 'batch'` 會將整個作業一同認可；需要交易支援並在發生錯誤時停止 |
| 檢查 | `status`、`inspect` 與空跑不會建立資料表或採用歷史記錄 |
| 完整性 | SQL 定義具備內容摘要；任意回呼函式必須提供穩定的 `checksum` |
| 回滾 | 遺失定義或遺失 `down` 處理常式會在執行任何回滾前拒絕整個計畫 |
| 重試 | 在發生不明確的連線失敗後不會盲目重試；請先檢查持久化的歷史記錄 |
| 清理 | 命令會關閉其持有的連線，並同時保留操作失敗與清理失敗的資訊 |

新的背景服務 PostgreSQL 與本機 SQLite 遷移執行會透過同一個引擎記錄檢查碼。較舊的程序式背景服務定義帶有宣告的 SHA-256 來源摘要，並在 CI 中對照其不可變的來源檔案進行檢查；轉譯與安裝路徑不會改變這些摘要。新的 SQL 定義使用 `defineSqlMigration` 直接從 SQL 推導其摘要。

全新的資料庫必須通過 `omnitron --json migrate up --daemon`，接著通過 `omnitron --json migrate verify --daemon`。沒有檢查碼的較舊日誌列會保持 `unverified` 狀態：檢查作業或另一次 `up` 都不會捏造歷史完整性，也不會取代已記錄的執行時間。新增檢查碼宣告不會覆寫現有的遷移主體與歷史記錄。使用這些宣告來更新背景服務時，需要支援[已檢查的中繼資料轉換](./backend-handoff.md#checksum-metadata-on-existing-migrations)的守護程式。候選 CLI 會在變更生命週期狀態前報告較舊的守護程式；這與套用結構描述遷移或採用歷史雜湊值無關。

PostgreSQL 與 SQLite 支援交易式結構描述變更。MySQL 的 DDL 可能會隱含認可，因此批次模式不支援 MySQL。SQLite 沒有跨程序的諮詢鎖：並行寫入者可能會因忙碌錯誤而失敗。請將部署序列化並明確處理該失敗。擁有驅動程式連線集區的程序必須同時監聽其非同步錯誤事件以及被拒絕的查詢 Promise。

批次模式接受根資料庫控制代碼，而非呼叫端持有的交易。外掛程式完成勾點會在批次認可後執行。`MigrationHookError.applied` 表示即使其觀察者失敗，資料庫變更仍已認可：請勿重新執行遷移主體來修復觀察者。

## 採用現有應用程式 {#adopt-an-existing-application}

保留已部署的日誌、版本名稱、檢查碼編碼與鎖定識別。請勿建立第二份日誌，或依據資料表是否存在來推斷執行狀態。

```typescript
import { createMigrationRunner, createMigrationHistory } from '@omnitron-dev/omnitron/migration';

const runner = createMigrationRunner(db, migrations, {
  advisoryLockKey: 'application.schema',
  history: createMigrationHistory({
    tableName: 'schema_migrations', keyColumn: 'version', keyType: 'integer',
    executedAtColumn: 'applied_at', checksumTable: 'schema_migration_checksums',
  }),
});
```

文字鎖定識別使用 PostgreSQL 的 `hashtext`，與先前使用 `pg_advisory_xact_lock(hashtext(...))` 的應用程式相容。在滾動式部署期間請保持識別不變。新的應用程式會使用內嵌檢查碼與單調遞增的 `execution_order`；現有日誌必須明確啟用其實際的配置方式。介面卡會拒絕不存在的排序欄位請求。PostgreSQL 歷史記錄查詢會遵循連線的 `search_path`；明確設定的 `schema` 則會將日誌固定至該結構描述。已設定的檢查碼輔助資料表僅在寫入時建立；檢查作業永遠不會建立它。自訂 `MigrationHistory` 方法可支援現有的儲存體限制，而無需重新實作執行、交易或鎖定邏輯。

沒有檢查碼的歷史記錄列屬於 **unverified**，而非原始碼未變更的證明。檢視已套用的成品後，請使用執行器的明確 `adoptChecksums()` 或 `baseline(names)` API。兩者都會取得遷移鎖定；兩者都不會覆寫現有的摘要。基準線（baseline）會在不執行遷移主體的情況下記錄執行狀態，因此需要具備結構描述已相符的證據。

`createHardenedRunner` 與 `runMigrationCli` 為現有部署保留了先前的 Titan 日誌、鎖定與函式原始碼檢查碼格式。其首次使用即信任（trust-on-first-use）與回滾飄移（rollback-drift）行為仍作為相容性原則保留；新的應用程式應使用 `createMigrationRunner`。舊版錯誤建構函式匯出為 `LegacyMigrationLockError` 與 `LegacyMigrationChecksumError`。

## 堆疊擁有的遷移 {#stack-owned-migrations}

資料庫相依性並不授權進行結構描述變更。請透過應用程式別名宣告單一遷移擁有者；資料庫名稱與套件目錄可以不同：

```typescript
apps: [{ name: 'api-service', cwd: 'apps/api', bootstrap: 'src/bootstrap.ts' }],
infrastructure: {
  services: {
    postgres: {
      preset: 'postgres',
      config: {
        databases: {
          api: {
            migrate: [
              {
                app: 'api-service',
                config: 'src/database/portal.migrations.ts',
                releaseConfig: 'dist/database/portal.migrations.js',
              },
              {
                app: 'api-service',
                config: 'src/database/market.migrations.ts',
                releaseConfig: 'dist/database/market.migrations.js',
              },
            ],
          },
        },
      },
    },
  },
}
```

單一繫結可以是物件而非陣列。`MigrationBinding` 型別由 `@omnitron-dev/omnitron` 匯出。每個模組都會匯出上方所示的現有 `defineMigrationConfig`。其歷史介面卡、檢查碼編碼與鎖定保持獨立；陣列指定的是執行順序，而非合併日誌。

`config` 是相對於應用程式所宣告的 `cwd`。一般套件建置必須在其編譯後的酬載中產生 `releaseConfig`。選取的本機發行版本與遠端部署都會使用已驗證成品中的該確切成員。遺失、變更或逸出邊界的成員將拒絕執行；匯入的別名會保留其生產者的套件。系統不會退回使用原始碼簽出或其他遷移器。

同一份正規化計畫會驅動本機啟動、遠端部署與診斷。在佈建之前，本機堆疊會驗證擁有權、路徑與解析後的連線目的地。在第一個遷移連線之前，每個設定都會在隔離的子程序中匯入並解析其定義。定義工廠只能載入定義；`connect()` 負責建立連線。接著系統會使用應用程式自身 SDK 的 `executeMigrationOperation` 來執行。SQL 與連線回呼函式在執行時期仍可能失敗；預檢並不能保證遷移一定會成功。

設定會接收完整解析後的 `DATABASE_URL`，包含 TLS 與工作階段選項。資料庫路徑必須與宣告的資料庫相符。查詢選項無法取代 URL 的主機、連接埠、資料庫或認證資訊。若同一個解析目的地存在相互衝突的擁有者，計畫將被拒絕。受管理的保存庫解析仍屬於堆疊現有環境合約的一部分；密鑰永遠不會作為命令引數傳遞。

遷移準備階段會在選取遷移擁有者之前，針對堆疊中的每個應用程式驗證 `settings.appEnv`。非遷移應用程式可以擁有自己的環境覆寫；然而未知的應用程式名稱仍會導致計畫被拒絕。每個被選取的遷移器只會接收其自身解析後的應用程式環境（包含受管理的密鑰），而非其他堆疊成員的環境。

所有請求的程式都會在執行任何遷移之前完成準備。失敗的遷移會阻擋候選應用程式的啟用，且中斷的遷移永遠不會自動重試。先前已認可的登錄表會保持已認可狀態：跨登錄表或跨資料庫之間不存在全域交易。在決定如何繼續之前，請使用相容的結構描述變更、備份以及 `status`/`verify`。

遠端堆疊上的明確遷移擁有者必須佔據單一無歧義的節點，並在消費者之前處理。若有多個擁有者分散在不同的節點上，會在佈建前遭到拒絕：目前的部署路徑沒有全域遷移屏障。複寫的應用程式不會被靜默縮減為任意的遷移擁有者。

### 現有指令碼 {#existing-scripts}

`migrate: true` 會保留慣例的 `src/database/migrate.ts` → `dist/database/migrate.js` 程式，並以資料庫名稱作為其應用程式別名。針對此相容性寫法，省略或設為根目錄的 `cwd` 會保留 `apps/<database>`；其他已宣告的 `cwd` 則會優先採用。該指令碼會接收 `DATABASE_URL` 與原始生產者加上應用程式前綴的連線欄位。此舊版合約無法保留 URL 查詢選項，且會直接拒絕這些選項而非捨棄 TLS 或路由設定。從未控制執行的 `migrationDir` 會遭到拒絕，並提示改為宣告明確繫結的修正方式。

未設定或設為 false 的選擇性加入表示不執行遷移。遠端節點不再根據 `DATABASE_URL` 或慣例指令碼的存在與否來推斷權限。舊版布林繫結描述每個節點的本機資料庫；對於共用資料庫，請使用明確的擁有者。非擁有者的節點配置永遠不會佈建或遷移其控制器的服務。

### 預覽與診斷 {#preview-and-diagnosis}

```bash
omnitron infra migrate --stack dev --dry-run
omnitron infra migrate --stack dev
```

獨立命令會使用相同的已宣告目標與已排序設定。它會讀取應用程式與堆疊的明確環境，或叫用端環境；它不會捏造連線預設值或擷取受管理的保存庫。已註冊或遠端堆疊需要由當選的控制器執行。如果沒有資料庫遷移原則存在，較舊且明確叫用的 `infra migrate` 路徑仍會依相依性順序執行工作區套件的 `migrate` 指令碼。明確的 false 原則永遠不會退回執行那些指令碼。

在 Omnitron 0.4.12 與 0.4.13 中，選取已宣告的堆疊並不會使擁有者解析後的應用程式環境可供此獨立命令使用。如果資料庫 URL 僅存在於該受管理環境中，規劃階段會在執行任何遷移 SQL 之前拒絕執行。已宣告的遷移擁有者與 CLI 解析其連線的能力屬於各自獨立的檢查項目。

Console 與 CLI 堆疊診斷會顯示擁有者與程式可用性，而不會執行設定或開啟資料庫連線。資料庫存取、結構描述相容性與遷移完成狀態仍屬於各自獨立的證據。執行時期工作者應透過唯讀的執行器 API 檢查其所需的結構描述，而不是在啟動時套用 DDL。

## 在首次寫入前檢查回退版本 {#post-write-recovery}

假設新版本新增了一個欄位並開始寫入資料。先前執行的應用程式可能無法再理解所儲存的資料列。在排定演練之前，請先檢視三個已發行的版本。

| 角色 | 檢視問題 |
| --- | --- |
| `incumbent` | 目前由哪個版本處理流量？ |
| `candidate` | 擬議版本新增了哪些遷移檔案？ |
| `recovery` | 在寫入開始後，哪個回退版本能保留該歷程記錄？ |

伺服器端進入點 `@omnitron-dev/omnitron/recovery-review` 會讀取本機 Git 原始碼、資訊清單與封存檔。此輔助函式會傳回需要在 QA 中檢查的遷移路徑。

```typescript
import {
  reviewPostWriteRecovery,
  type RecoveryReviewRequest,
} from '@omnitron-dev/omnitron/recovery-review';

export async function migrationsToRehearse(input: RecoveryReviewRequest) {
  const review = await reviewPostWriteRecovery(input);
  return review.addedMigrations;
}
```

將 `registeredRoot` 指定為絕對實體組態目錄，並將 `apps` 指定為包含靜態酬載在內的完整產出物別名清單。每個角色都需要各自的 `release`、`manifestSha256`、`storeRoot` 與 `sourceRoot`。請使用已發行的資訊清單位元組，以及與已註冊專案具有相同組態前綴的乾淨原始碼檢出複本。

不相符的結果可用於識別未記錄的檔案、缺失的原始碼或已變更的總和檢查碼。請保留原始清冊並調查受影響的角色。`reviewHistoricalMigrationScope` 可針對支援的打包工具說明歷史產生器邊界，但它並不授予任何部署權限。

即使原始碼檢視通過，仍會留下資料相容性的問題。請在隔離的 QA 環境中執行復原資格驗證 Pipeline，測試新的寫入操作，並針對這些資料列驗證回退版本。請保留成功的執行 ID 與探測提交（probe commit）。詳情請參閱[版本佐證需求](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/README.md#check-three-issued-releases-offline)。

## 程式化使用與職責邊界 {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` 是 CLI 的可重複使用操作層。它負責清理連線並傳回完整性資訊。直接執行器公開了 `up`、`upTo`, `down`、`reset`、`inspect`、`baseline` 與 `adoptChecksums`。`createMigrationRunnerWithPlugins` 在不變更執行引擎的情況下新增生命週期掛鉤。請在執行器目前的連線中使用 `migrationSqlClient(db)` 進行參數化 SQL 查詢。`loadMigrationFiles(directory)` 與相容性 CLI 共用 Node 檔案載入器，並保留明確匯出的總和檢查碼。`migrationLockKey(databaseName)` 會為啟動掛鉤重現該 CLI 的歷史鎖定識別身分；請在所有進入點之間維持相同的識別身分。

Kysera 仍可獨立安裝並負責永續性機制。Titan 新增了 DI、連線生命週期與環境交易內容（ambient transaction context）。Omnitron 則提供維運預設值、命令與診斷功能。應用程式負責結構描述變更與特定領域的資料轉換。Console 僅取用 RPC 結果；它不包含遷移引擎，也永遠不會擁有資料庫憑證。

如需復原與通知傳遞的相關說明，請參閱[維運診斷](diagnostics.md)。

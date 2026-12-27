---
id: "zh-tw/omnitron/migrations"
slug: "/zh-tw/docs/omnitron/migrations"
title: "資料庫遷移"
description: "透過共享的 Omnitron API 與 CLI 定義、檢查並執行資料庫遷移。"
locale: "zh-tw"
canonicalId: "omnitron/migrations"
canonicalSha256: "2151783160b26999"
---

# 資料庫遷移 {#database-migrations}

使用 `@omnitron-dev/omnitron/migration` 進行遷移定義、執行與檢查。`omnitron migrate` 使用相同的 API。應用程式不需要額外的 Kysera 相依套件或第二個遷移 CLI。

## 從單一組態開始 {#start-with-one-configuration}

安裝 Omnitron 與您的應用程式所使用的驅動程式。此 PostgreSQL 範例透過精簡配接器借用連線池；它不會初始化 Titan DI 或啟動常駐程式（daemon）。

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

`--config path/to/config.ts` 可選取其他組態。預設命令為 `status`；檢查永遠不會套用遷移。`--daemon` 明確選取常駐程式的登錄檔（registry）與資料庫，且無法與 `--config` 同時使用。`--to NAME` 會套用包含該項目在內的前綴；`--steps N` 僅適用於 `down`。無效或互相衝突的引數會在開啟資料庫前直接失敗。

`verify` 在偵測到定義變更、檔案遺失**或未知的檢查碼**時會以結束碼 2 結束。成功執行會以 0 結束；其他失敗情況會使用非零結束碼，並包含原因與復原指引。JSON 輸出採用標準的 Omnitron `{ ok, data }` / `{ ok: false, error, diagnostic }` 契約。

直接透過 CLI 寫入遷移需要獨立生命週期授權（standalone lifecycle authority）。在已註冊的控制器上，請使用[後端結構描述計畫](./cli.md#backend-replacement)進行常駐程式結構描述變更。對於提供套件遷移指令碼的獨立生態系統，`omnitron infra migrate --dry-run` 會依相依順序條列已解析的套件。

## 保證與限制 {#guarantees-and-limits}

| 機制 | 行為 |
| --- | --- |
| 執行 | Kysera 擁有單一執行引擎，包含 CLI 與 Titan 相容性 API |
| PostgreSQL 鎖定 | 由單一釘選（pinned）連線持有諮詢鎖定（advisory lock）並執行遷移；單連線池即可運作 |
| 預設不可分割性 | 每個遷移主體、歷史記錄列與檢查碼會一起認可（commit） |
| 批次不可分割性 | `transactionMode: 'batch'` 會將整個操作一起認可；需要交易支援並在發生錯誤時停止 |
| 檢查 | `status`、`inspect` 與試運行（dry run）不會建立資料表或採用歷史記錄 |
| 完整性 | SQL 定義具有內容摘要；任意回呼函式必須提供穩定的 `checksum` |
| 回滾 | 遺失定義或遺失 `down` 處理函式會在執行任何回滾前拒絕整個計畫 |
| 重試 | 在不確定的連線失敗後不進行盲目重試；應先檢查持久化的歷史記錄 |
| 清理 | 命令會關閉其擁有的連線，並同時保留操作與清理失敗的資訊 |

新的常駐程式 PostgreSQL 與本機 SQLite 遷移執行會透過同一個引擎記錄檢查碼。較舊的程序式常駐程式定義帶有宣告的 SHA-256 原始碼摘要，並在 CI 中對照其不可變原始檔案進行檢查；轉譯（transpilation）與安裝路徑不會改變這些摘要。新的 SQL 定義使用 `defineSqlMigration` 直接從 SQL 衍生其摘要。

全新的資料庫必須通過 `omnitron --json migrate up --daemon`，接著通過 `omnitron --json migrate verify --daemon`。沒有檢查碼的舊日誌列會維持為 `unverified`：無論是檢查或再次執行 `up`，都不會憑空捏造歷史完整性或取代已記錄的執行時間。加上檢查碼宣告並不會重寫現有的遷移主體與歷史記錄。使用這些宣告更新常駐程式需要支援[已檢查中繼資料轉換](./backend-handoff.md#checksum-metadata-on-existing-migrations)的 Guardian。候選 CLI 會在變更生命週期狀態之前回報較舊的 Guardian；這與套用結構描述遷移或採用歷史雜湊值是分開的。

PostgreSQL 與 SQLite 支援交易式結構描述變更。MySQL DDL 可能會隱含認可，因此批次模式拒絕使用 MySQL。SQLite 沒有跨程序的諮詢鎖定：並行寫入者可能會因忙碌錯誤而失敗。請序列化部署並明確處理該失敗。擁有驅動程式連線池的程序必須同時觀察其非同步錯誤事件以及被拒絕的查詢 Promise。

批次模式接受根資料庫控制代碼（root database handle），而非呼叫端擁有的交易。外掛程式完成勾點（hook）會在批次認可後執行。`MigrationHookError.applied` 表示資料庫變更已經認可，即使其觀察者失敗亦然：切勿重新執行遷移主體來修復觀察者。

## 採用現有應用程式 {#adopt-an-existing-application}

保留已部署的日誌、版本名稱、檢查碼編碼與鎖定識別。切勿建立第二個日誌，也不要根據資料表是否存在來推斷執行狀態。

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

文字鎖定識別使用 PostgreSQL 的 `hashtext`，與先前使用 `pg_advisory_xact_lock(hashtext(...))` 的應用程式相容。在滾動部署期間請保持該識別不變。新應用程式使用內嵌檢查碼與單調遞增的 `execution_order`；現有日誌必須明確選擇符合其實際配置（layout）的設定。若請求的排序欄位不存在，配接器將會拒絕執行。PostgreSQL 歷史記錄查詢會遵循連線的 `search_path`；明確設定的 `schema` 會將日誌釘選至該結構描述。已設定的檢查碼附屬檔案（sidecar）僅在寫入時建立；檢查操作永遠不會建立它。自訂的 `MigrationHistory` 方法支援現有的儲存限制，無需重新實作執行、交易或鎖定機制。

缺乏檢查碼的歷史記錄列屬於**未驗證（unverified）**，不能作為原始碼未經變更的證明。檢視已套用的成品後，請使用執行器明確提供的 `adoptChecksums()` 或 `baseline(names)` API。兩者都會取得遷移鎖定，且都不會覆寫現有摘要。基準線（baseline）會在不執行遷移主體的情況下記錄執行狀態，因此需要證據證明結構描述已經相符。

`createHardenedRunner` 與 `runMigrationCli` 為現有部署保留了先前的 Titan 日誌、鎖定與函式原始碼檢查碼格式。其首次使用時信任（trust-on-first-use）與回滾飄移（rollback-drift）行為仍作為相容性原則保留；新應用程式應使用 `createMigrationRunner`。舊版錯誤建構函式以 `LegacyMigrationLockError` 與 `LegacyMigrationChecksumError` 匯出。

## Stack 擁有的遷移 {#stack-owned-migrations}

資料庫相依性並不代表授權結構描述變更。請透過應用程式別名宣告一個遷移擁有者；資料庫名稱與套件目錄可以不同：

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

單一繫結（binding）可以是一個物件而非陣列。`MigrationBinding` 型別從 `@omnitron-dev/omnitron` 匯出。每個模組會匯出如上所示的現有 `defineMigrationConfig`。其歷史記錄配接器、檢查碼編碼與鎖定維持獨立；陣列指定的是執行順序，而非合併的日誌。

`config` 是相對於應用程式所宣告的 `cwd`。一般套件建置必須在其編譯後的承載（payload）中產生 `releaseConfig`。選取的本機版本與遠端部署會使用已驗證成品中的該確切成員。若成員遺失、變更或逸出（escaping），將會拒絕執行；匯入的別名會保留其產生者的套件。不會退回到原始碼簽出或其他遷移器。

同一份正規化計畫會驅動本機啟動、遠端部署與診斷。在佈建之前，本機 Stack 會驗證擁有權、路徑與解析後的連線目的地。在首次遷移連線之前，每個組態都會在隔離的子程序中匯入並解析其定義。定義工廠（factory）只能載入定義；`connect()` 負責建立連線。接著，執行階段會使用應用程式自身 SDK 中的 `executeMigrationOperation`。SQL 與連線回呼在執行時期仍可能失敗；事前檢查（preflight）並不保證遷移一定會成功。

組態會收到完整解析後的 `DATABASE_URL`，包含 TLS 與工作階段選項。資料庫路徑必須與宣告的資料庫相符。查詢選項無法取代 URL 的主機、連接埠、資料庫或認證資訊。若同一個解析後的目的地存在相互衝突的擁有者，計畫將會被拒絕。受管保存庫（vault）解析仍屬於 Stack 現有環境契約的一部分；機密資訊永遠不會作為命令引數傳遞。

遷移準備階段會在選取遷移擁有者之前，針對 Stack 中的每個應用程式驗證 `settings.appEnv`。非遷移應用程式可以擁有自己的環境覆寫設定；未知的應用程式名稱仍會導致計畫被拒絕。每個選取的遷移器僅會收到其自身解析後的應用程式環境（包含受管機密），而非其他 Stack 成員的環境。

所有請求的程式都會在執行任何遷移前完成準備。失敗的遷移會阻擋候選應用程式啟用，且中斷的遷移永遠不會自動重試。先前已認可的登錄檔會維持認可狀態：跨登錄檔或跨資料庫不存在全域交易。在決定如何恢復之前，請使用相容的結構描述變更、備份以及 `status`/`verify`。

遠端 Stack 上明確的遷移擁有者必須佔據單一且明確的節點，並在消費者之前處理。若多個擁有者分散在不同節點上，會在佈建前遭到拒絕：目前的部署路徑沒有全域遷移屏障（barrier）。已複製（replicated）的應用程式不會被靜默縮減為任意單一遷移擁有者。

### 現有指令碼 {#existing-scripts}

`migrate: true` 保留了慣例的 `src/database/migrate.ts` → `dist/database/migrate.js` 程式，並以資料庫名稱作為其應用程式別名。在此相容性寫法中，省略或為根目錄的 `cwd` 會保留 `apps/<database>`；其他已宣告的 `cwd` 則優先採用。指令碼會收到 `DATABASE_URL` 以及原始產生者的應用程式前綴連線欄位。此舊版契約無法保留 URL 查詢選項，若存在查詢選項將會直接拒絕，而不是捨棄 TLS 或路由設定。從未控制執行的 `migrationDir` 會遭到拒絕，並提示改為宣告明確繫結的修正方式。

未設定或設為 false 的選擇性加入（opt-in）表示不進行遷移。遠端節點不再從 `DATABASE_URL` 或慣例指令碼的存在推斷權限。舊版布林繫結描述每個節點的本機資料庫；對於共享資料庫請使用明確擁有者。非擁有者的節點配置永遠不會佈建或遷移其控制器的服務。

### 預覽與診斷 {#preview-and-diagnosis}

對於已登錄的 Stack，遷移會透過常駐程式的 `OmnitronProject` 檢閱與執行契約（`reviewStackMigrations`、`migrateStack`、`getStackMigration`）執行：

```bash
# 1. Inspect resolved owners, migration bindings and review digest without DB writes:
omnitron --json infra migrate --stack sample/dev --dry-run

# 2. Stop applications while keeping database infrastructure online:
omnitron --json stack stop sample dev --keep-infrastructure --dry-run
omnitron --json stack stop sample dev --keep-infrastructure --review <stop-digest>

# 3. Execute that exact reviewed plan with a fresh operation UUID:
omnitron --json infra migrate --stack sample/dev \
  --review <migration-digest> \
  --request-id <operation-uuid>

# 4. Inspect an existing operation receipt without executing or releasing it:
omnitron --json infra migrate --stack sample/dev --status <operation-uuid>
```

單獨執行 `omnitron infra migrate --stack <project>/<stack>` 而未帶入 `--dry-run`、`--status`，或同時帶入 `--review <sha256>` 與 `--request-id <uuid>`，會在開啟任何資料庫連線前遭到拒絕。重複使用現有的 `--request-id` 永遠不會重播遷移；請改用 `--status <uuid>` 檢查其狀態。選擇性的 `[app]` 可將檢閱或執行範圍縮小至單一應用程式別名。只要回執（receipt）的 `state` 不是 `succeeded`，`--status` 就會以非零結束碼結束。

在沒有已登錄 Stack 遷移原則的獨立生態系統上，若未帶入 `--stack`，`omnitron infra migrate [app] [--dry-run]` 會解析帶有 `migrate` 指令碼的工作區套件，並依相依順序對每個套件執行一次 `pnpm run migrate`。明確的 `migrate: false` 原則永遠不會落回工作區指令碼。

Console 與 CLI 的 Stack 診斷功能會顯示擁有者與程式可用性，而不會執行組態或開啟資料庫連線。資料庫存取、結構描述相容性與遷移完成狀態仍屬於各自獨立的證據。執行時期背景工作程式（worker）應透過唯讀執行器 API 檢查其所需的結構描述，而非在啟動時套用 DDL。

## 在第一次寫入前檢查回退版本 {#post-write-recovery}

假設新版本新增了一個欄位並開始寫入該欄位，先前執行的應用程式可能無法再理解所儲存的資料列。在安排演練之前，請先審查三個已發佈的版本。

| 角色 | 問題 |
| --- | --- |
| `incumbent` | 目前由哪個版本提供流量服務？ |
| `candidate` | 擬議的新版本新增了哪些遷移檔案？ |
| `recovery` | 在開始寫入後，哪個回退版本能保留該歷程記錄？ |

伺服器端進入點 `@omnitron-dev/omnitron/recovery-review` 會讀取本機 Git 原始碼、資訊清單與封存檔。此輔助函式會回傳要在 QA 中檢查的遷移路徑。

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

請將 `registeredRoot` 設為實體組態目錄的絕對路徑，並將 `apps` 設為包含靜態酬載在內的完整產物別名清單。每個角色都需要各自的 `release`、`manifestSha256`、`storeRoot` 與 `sourceRoot`。請使用已發佈的資訊清單位元組，以及與已註冊專案具有相同組態前綴的乾淨原始碼簽出（checkout）。

若發生不相符的情況，即可識別出未記錄的檔案、缺失的原始碼或已變更的總和檢查碼。請保留原始清冊並調查受影響的角色。`reviewHistoricalMigrationScope` 可為支援的打包工具說明歷史產生器邊界，但它不會授予任何部署權限。

同一個 `@omnitron-dev/omnitron/recovery-review` 進入點也會匯出在離線資格驗證期間使用的處理常式復原與紀錄驗證輔助函式：

- `prepareHandlerRecovery(request)` 與 `stageHandlerRecoveryInputs(request, staging)`
  會在三個角色之間驗證並暫存處理常式變更輸入。
- `reviewHandlerRecovery(request, proof)` 會根據擷取的重播證據
  （`HandlerReplayEvidence`）檢查已暫存的復原計畫。
- `reviewEsbuildInputs(request)` 會跨發佈產物驗證已釘選的 esbuild 設定檔輸入
  （`EsbuildProfile`、`EsbuildPins`）。
- `verifyRecoveryTranscript(input)` 會根據預期的資格驗證結果
  （`RecoveryQualificationExpected`）驗證已記錄的復原紀錄。

即使原始碼審查成功，仍會留下資料相容性的問題。請在隔離的 QA 環境中執行復原資格驗證
Pipeline、實際測試新的寫入作業，並針對這些資料列檢查回退版本。請保留成功的執行
ID 與探測提交。請參閱[發佈證據需求](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/README.md#check-three-issued-releases-offline)。

## 經審查的新增式 PostgreSQL 遷移與資料擁有者 {#reviewed-additive-postgres-migrations}

一般的 `preserve` 與 `seamless` 部署檢查會拒絕在遷移歷程記錄中新增項目。若要跨不可變的作用中版本
**A**（現行版本）、已準備的候選版本 **B**，以及另一個已準備的獨立回退版本 **C**（與 B
共用遷移歷程記錄與靜態檔案，同時能夠服務由 B 寫入的資料）套用經審查的新增式 PostgreSQL
遷移，請將 `pnpm exec xec migrate-release` 與接收端上獨立安裝的 PostgreSQL 資料擁有者搭配使用。

### 先決條件 {#reviewed-additive-prerequisites}

- 分離的應用程式與遷移資料庫登入帳號，並對所有寫入端具備外部控制權。
- 控制器上已驗證的還原點與稽核儲存空間。
- 由經審查的 Pipeline 定義所產生、並在註冊前完成檢查的隔離式完整與中斷 QA 演練證據
  （包含重播）。
- 現有部署在明確註冊之前會保留其目前的遷移原則；CLI 無法在主機上註冊資料擁有者。

### 操作人員工作流程 {#reviewed-additive-workflow}

1. **暫存相同 SDK 的回退版本（有需要時）：**使用
   `pnpm exec xec recovery-handlers --dry-run`（接著執行 `--review <digest>`），將針對提交
   B 的經審查 TypeScript 處理常式取代項目暫存至私有 Git 參照
   （`refs/omnitron/recovery/handlers-<review>`），使用 `xec recovery-export`
   匯出，並使用 `xec recovery-issue` 發佈。透過 `@omnitron-dev/omnitron/recovery-review`
   中的 `reviewRegistryCliRelease` 獨立驗證現行版本的歷史遷移程式。
2. **驗證版本組合資格：**`pnpm exec xec migrate-release plan` 會為版本 A、B 與 C 以及協定
   3 探測提交寫入一份手動 Pipeline 定義（若使用處理常式差異，請在 `plan`、`enrollment`、
   `review` 與 `apply` 中一致加上 `--approval` 與 `--approval-sha256`）。
3. **匯出並比對註冊輸入：**在 QA Pipeline 成功後，`pnpm exec xec migrate-release enrollment`
   會在繫結主機的資料擁有者之前，先匯出資格驗證摘要與擁有者指紋（`deploymentAuthorized: false`）。
4. **審查與套用：**執行 `pnpm exec xec migrate-release review`，檢視回傳的 `digest`，接著搭配
   `--review <digest>` 與一個全新的小寫 `--operation-id <uuid>` 執行
   `pnpm exec xec migrate-release apply`。

| 處置結果 | 意義 |
| --- | --- |
| `accepted` | 候選版本 B 已通過驗證與穩定就緒狀態（連續 `3` 個健康時間窗）。 |
| `returned` | 現行版本 A 已在原始已驗證結構描述上恢復運作，或回退版本 C 已在推進後的結構描述上通過驗證。 |
| `cancelled` | 初始寫入端隔離遭拒，並附帶未變更的證明。 |
| `held` | 不存在經證實的下一步動作；請保留預留狀態並透過 `xec migrate-release status --operation-id <uuid>` 進行檢查。 |

### 資料擁有者 API — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` 會匯出已註冊接收端所使用的主機端 PostgreSQL
資料擁有者基本元件（透過 `$OMNITRON_HOME/migration-owner/owner.sock` 下的私有 `0600` Unix socket
提供 `OmnitronPreservedDataOwner`）：

| 匯出項目 | 職責 |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | 將已核准的 `MigrationContext`（`qualification`、`layout`）、操作 UUID、`MigrationDataHost` 與 `PostgresMigrationStore` 繫結至本機已驗證的 Netron 擁有者 socket |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | 跨資料庫隔離 PostgreSQL 寫入端角色並讀取屏障狀態 |
| `PostgresMigrationStore` / `observePostgresMigration` | 持久化保存命令回條、驗證每月分割區並觀察實體結構描述／歷程記錄狀態 |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | 執行經審查的保留遷移轉換並計算標準 SHA-256 審查摘要 |
| `reviewRegistryCliRelease` | 依據原始碼、SDK 與鎖定檔釘選項目（`RegistryCliReleaseRequest`）驗證歷史登錄檔發佈的遷移程式 |

如需失敗模式、協調規則與復原邊界，請參閱[已安裝資料擁有者合約](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/PRESERVED-MIGRATIONS.md)。

## 程式化使用與職責邊界 {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` 是 CLI 的可重用操作層，負責連線清理並回傳完整性資訊。直接執行器會公開
`up`、`upTo`、`down`、`reset`、`inspect`、`baseline` 與 `adoptChecksums`。`createMigrationRunnerWithPlugins`
可在不變更執行引擎的情況下新增生命週期勾點。在執行器目前的連線中執行參數化 SQL 時，請使用
`migrationSqlClient(db)`。`loadMigrationFiles(directory)` 與相容性 CLI 共用 Node
檔案載入器，並保留明確匯出的總和檢查碼。`migrationLockKey(databaseName)` 會為啟動勾點重現該 CLI
的歷史鎖定識別身分；請在所有進入點之間保持相同的識別身分。

Kysera 仍可獨立安裝，並負責持久化機制。Titan 新增了相依性注入（DI）、連線生命週期與環境交易上下文。Omnitron
則新增營運預設值、命令與診斷功能。應用程式負責結構描述變更與特定領域的資料轉換。Console
僅取用 RPC 結果；它沒有遷移引擎，也絕不會擁有資料庫憑證。

如需復原與通知傳遞的相關資訊，請參閱[營運診斷](diagnostics.md)。

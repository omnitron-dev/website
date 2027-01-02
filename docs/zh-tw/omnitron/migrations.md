---
id: "zh-tw/omnitron/migrations"
slug: "/zh-tw/docs/omnitron/migrations"
title: "資料庫遷移"
description: "透過共用的 Omnitron API 與 CLI 定義、檢查並執行資料庫遷移。"
locale: "zh-tw"
canonicalId: "omnitron/migrations"
canonicalSha256: "6a498271297cea00"
---

# 資料庫遷移 {#database-migrations}

請使用 `@omnitron-dev/omnitron/migration` 來定義、執行與檢查遷移。`omnitron migrate` 使用相同的 API。應用程式不需要額外的 Kysera 相依套件或第二個遷移 CLI。

## 從單一設定開始 {#start-with-one-configuration}

安裝 Omnitron 以及您的應用程式所使用的驅動程式。這個 PostgreSQL 範例透過精簡配接器借用連線池；它不會初始化 Titan DI 或啟動常駐程式。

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

`--config path/to/config.ts` 可選擇其他設定。預設命令為 `status`；檢查操作絕不會套用遷移。`--daemon` 會明確選取常駐程式的登錄表與資料庫，且無法與 `--config` 同時使用。`--to NAME` 會套用包含該名稱在內的前置遷移；`--steps N` 僅適用於 `down`。無效或相互衝突的引數會在開啟資料庫前直接失敗。

當遇到已變更的定義、遺失的檔案**或未知的檢查碼**時，`verify` 會以結束代碼 2 結束。成功的操作會以 0 結束；其他失敗則使用非零結束代碼，並包含原因與復原指引。JSON 輸出採用標準的 Omnitron `{ ok, data }` / `{ ok: false, error, diagnostic }` 合約。

直接透過 CLI 寫入遷移需要獨立的生命週期管理權限。在已註冊納管的控制器上，請使用[後端結構描述計畫](./cli.md#backend-replacement)來進行常駐程式的結構描述變更。對於提供套件遷移指令碼的獨立生態系統，`omnitron infra migrate --dry-run` 會依相依順序條列出解析後的套件。

## 保證與限制 {#guarantees-and-limits}

| 機制 | 行為 |
| --- | --- |
| 執行 | 由 Kysera 負責單一引擎，包含 CLI 與 Titan 相容性 API |
| PostgreSQL 鎖定 | 由單一固定連線持有諮詢鎖並執行遷移；單一連線的連線池即可運作 |
| 預設原子性 | 每筆遷移主體、歷史紀錄列與檢查碼會一同提交 |
| 批次原子性 | `transactionMode: 'batch'` 會將整個操作一同提交；需要交易支援並在發生錯誤時停止 |
| 檢查 | `status`、`inspect` 與試運行不會建立資料表或納管歷史紀錄 |
| 完整性 | SQL 定義具備內容摘要；任意回呼函式必須提供穩定的 `checksum` |
| 回滾 | 遺失定義或遺失 `down` 處理函式會在任何回滾開始前拒絕整個計畫 |
| 重試 | 發生不明確的連線失敗後不得盲目重試；應先檢查耐久歷史紀錄 |
| 清理 | 命令會關閉其持有的連線，並保留操作失敗與清理失敗的資訊 |

新的常駐程式 PostgreSQL 與本機 SQLite 遷移執行會透過同一個引擎記錄檢查碼。較舊的程序式常駐程式定義帶有宣告的 SHA-256 原始碼摘要，並在 CI 中與其不可變的原始檔案比對驗證；轉譯與安裝路徑不會改變這些摘要。新的 SQL 定義則使用 `defineSqlMigration` 直接從 SQL 推導摘要。

全新的資料庫必須先通過 `omnitron --json migrate up --daemon`，接著通過 `omnitron --json migrate verify --daemon`。沒有檢查碼的舊日誌列會維持為 `unverified`：檢查操作或再次執行 `up` 都不會憑空偽造歷史完整性或取代已記錄的執行時間。加入檢查碼宣告不會重寫現有的遷移主體與歷史紀錄。使用這些宣告來更新常駐程式，需要支援[已檢查的中繼資料轉換](./backend-handoff.md#checksum-metadata-on-existing-migrations)的守護程式。候選 CLI 會在變更生命週期狀態前報告較舊的守護程式；這與套用結構描述遷移或納管歷史雜湊值是分開的。

PostgreSQL 與 SQLite 支援交易式結構描述變更。MySQL 的 DDL 可能會隱含提交，因此批次模式會拒絕 MySQL。SQLite 沒有跨程序諮詢鎖：並行寫入者可能會因忙碌錯誤而失敗。請序列化部署作業並明確處理該失敗。擁有驅動程式連線池的程序必須同時監聽其非同步錯誤事件與遭拒絕的查詢 Promise。

批次模式接受根資料庫控制代碼，而非呼叫端持有的交易。外掛完成勾點會在批次提交後執行。`MigrationHookError.applied` 表示資料庫變更已經提交，即使其觀察者失敗亦然：切勿透過重新執行遷移主體來修復觀察者。

## 納管現有應用程式 {#adopt-an-existing-application}

保留已部署的日誌、版本名稱、檢查碼編碼與鎖定識別。切勿建立第二份日誌，也不要根據資料表是否存在來推斷遷移是否已執行。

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

文字鎖定識別使用 PostgreSQL `hashtext`，與先前使用 `pg_advisory_xact_lock(hashtext(...))` 的應用程式相容。在滾動部署期間請保持該識別不變。新的應用程式使用內嵌檢查碼與單調遞增的 `execution_order`；現有日誌則必須明確選用其實際的版面配置。若要求的排序欄位不存在，配接器會予以拒絕。PostgreSQL 歷史紀錄查詢遵循連線的 `search_path`；明確指定的 `schema` 會將日誌固定至該結構描述。設定的檢查碼輔助儲存（sidecar）僅會在寫入時建立；檢查操作絕不會建立它。自訂的 `MigrationHistory` 方法支援現有的儲存限制，而無需重新實作執行、交易或鎖定邏輯。

沒有檢查碼的歷史紀錄列屬於**未驗證（unverified）**，不能證明原始碼未曾變更。在審查已套用的產出物後，請使用執行器明確的 `adoptChecksums()` 或 `baseline(names)` API。兩者皆會取得遷移鎖定，且都不會覆寫現有的摘要。基準線（baseline）會在不執行遷移主體的情況下記錄執行狀態，因此需要有證據顯示結構描述已相符。

`createHardenedRunner` 與 `runMigrationCli` 為現有部署保留了先前的 Titan 日誌、鎖定與函式原始碼檢查碼格式。其首次使用即信任（trust-on-first-use）與回滾漂移（rollback-drift）行為仍作為相容性原則保留；新應用程式應使用 `createMigrationRunner`。舊版錯誤建構函式則以 `LegacyMigrationLockError` 與 `LegacyMigrationChecksumError` 匯出。

## 堆疊擁有的遷移 {#stack-owned-migrations}

資料庫相依性本身並不代表授權變更結構描述。請依應用程式別名宣告單一遷移擁有者；資料庫名稱與套件目錄可以不同：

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

單一繫結可以是物件而非陣列。`MigrationBinding` 型別由 `@omnitron-dev/omnitron` 匯出。每個模組會匯出如上所示的既有 `defineMigrationConfig`。其歷史配接器、檢查碼編碼與鎖定各自獨立；陣列指定的是執行順序，而非合併的日誌。

`config` 相對於應用程式宣告的 `cwd`。一般套件建置必須在其編譯後的承載內容中輸出 `releaseConfig`。選定的本機發行版與遠端部署會使用該已驗證產出物中的確切成員。若成員遺失、已變更或逸出路徑範圍，將會拒絕執行；匯入的別名會保留其產生者的套件。系統不會退回使用原始碼簽出或其他遷移程式。

相同的正規化計畫會驅動本機啟動、遠端部署與診斷。在佈建之前，本機堆疊會驗證擁有權、路徑以及解析後的連線目的地。在建立第一個遷移連線之前，系統會在隔離的子程序中匯入每個設定並解析其定義。定義工廠必須僅負責載入定義；`connect()` 才負責建立連線。接著執行階段會使用應用程式自身 SDK 中的 `executeMigrationOperation`。SQL 與連線回呼在執行時期仍可能失敗；預檢通過並不保證遷移一定會成功。

設定會收到完整的已解析 `DATABASE_URL`，包含 TLS 與工作階段選項。資料庫路徑必須與宣告的資料庫相符。查詢選項不能覆蓋 URL 的主機、連接埠、資料庫或憑證。若同一解析目的地存在衝突的擁有者，計畫將會被拒絕。受管保存庫（vault）解析仍是堆疊現有環境合約的一部分；機密資訊絕不會作為命令引數傳遞。

遷移準備階段會在選取遷移擁有者之前，針對堆疊中的每個應用程式驗證 `settings.appEnv`。不執行遷移的應用程式可以擁有自己的環境覆寫設定；但未知的應用程式名稱仍會導致計畫遭拒。每個選定的遷移程式只會收到其自身已解析的應用程式環境（包含受管機密），而不會收到其他堆疊成員的環境。

所有請求的程式會在執行任何遷移前完成準備。失敗的遷移會阻擋候選應用程式啟用，且中斷的遷移絕不會自動重試。先前已提交的登錄表會維持已提交狀態：跨登錄表或跨資料庫之間沒有全域交易。在決定如何繼續執行之前，請使用相容的結構描述變更、備份以及 `status`/`verify`。

遠端堆疊上的明確遷移擁有者必須位於單一無歧義的節點上，並在取用端之前處理。分散在不同節點上的多個擁有者會在佈建前遭拒：目前的部署路徑沒有全域遷移屏障。複寫的應用程式不會被靜默縮減為任意的遷移擁有者。

### 現有指令碼 {#existing-scripts}

`migrate: true` 會保留傳統的 `src/database/migrate.ts` → `dist/database/migrate.js` 程式，並以資料庫名稱作為其應用程式別名。針對此相容性寫法，省略或設為根目錄的 `cwd` 會保留為 `apps/<database>`；若另行宣告其他 `cwd` 則優先採用。該指令碼會收到 `DATABASE_URL` 以及原產生者以應用程式為前綴的連線欄位。此舊版合約無法保留 URL 查詢選項，因此會予以拒絕，而非捨棄 TLS 或路由設定。從未實際控制執行的 `migrationDir` 也會遭拒，並提供改為宣告明確繫結的修正指引。

未設定或設為 false 的選用設定代表不執行遷移。遠端節點不再根據 `DATABASE_URL` 或傳統指令碼的存在與否來推斷權限。舊版布林繫結描述的是每個節點的本機資料庫；對於共用資料庫，請使用明確的擁有者。非擁有者節點配置絕不會佈建或遷移其控制器的服務。

### 預覽與診斷 {#preview-and-diagnosis}

對於已註冊的堆疊，遷移會透過常駐程式的 `OmnitronProject` 審查與執行合約（`reviewStackMigrations`、`migrateStack`、`getStackMigration`）來運行：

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

# 5. Review and execute prepared local release migrations with a per-program ledger:
omnitron --json infra migrate --stack sample/dev --release <release-id> --ledger migration-ledger.json --dry-run
omnitron --json infra migrate --stack sample/dev --release <release-id> --ledger migration-ledger.json \
  --review <migration-digest> --request-id <operation-uuid>
```

加上 `--release <id> --ledger <file>`（每個遷移程式最多 512 KiB 的有序 JSON 陣列）會路由至 `OmnitronProject.reviewReleaseMigrations` 與 `migrateRelease`，針對保留的 PostgreSQL 繫結驗證每個程式清冊（ledger），審查最多一項唯讀閘道掛載變更（`gatewayTransition`、`activationAuthorized: false`），在應用程式關閉*之前*報告作用中的資源衝突（並在執行前立即重新檢查），且僅允許在經證實已退役的 PostgreSQL 容器（`retiredBackup`）上採用經審查的未知傾印檔略過機制。

單獨執行 `omnitron infra migrate --stack <project>/<stack>` 而未加上 `--dry-run`、`--status`，或同時提供 `--review <sha256>` 與 `--request-id <uuid>`，會在開啟任何資料庫連線前遭拒。重複使用既有的 `--request-id` 絕不會重播遷移；請改用 `--status <uuid>` 檢查其狀態。選填的 `[app]` 可將審查或執行範圍縮小至單一應用程式別名。只要回執的 `state` 不是 `succeeded`，`--status` 就會以非零代碼結束。

在沒有 `--stack` 且無已註冊堆疊遷移原則的獨立生態系統上，`omnitron infra migrate [app] [--dry-run]` 會解析具有 `migrate` 指令碼的工作區套件，並依相依順序為每個套件執行一次 `pnpm run migrate`。明確設定的 `migrate: false` 原則絕不會退回執行工作區指令碼。

Console 與 CLI 堆疊診斷會顯示擁有者與程式可用性，而不會執行設定或開啟資料庫連線。資料庫存取權限、結構描述相容性與遷移完成狀態仍屬於彼此獨立的驗證依據。執行時期背景工作應透過唯讀的執行器 API 檢查其所需的結構描述，而不是在啟動時套用 DDL。

## 在第一次寫入前檢查回退版本 {#post-write-recovery}

假設新版本新增了一個欄位並開始寫入該欄位。先前執行的應用程式可能無法再理解已儲存的資料列。請在排程預演前檢視三個已發行的版本。

| 角色 | 確認問題 |
| --- | --- |
| `incumbent` | 目前由哪個版本處理流量？ |
| `candidate` | 擬議版本新增了哪些遷移檔案？ |
| `recovery` | 在寫入開始後，哪個回退版本可以保留該歷史紀錄？ |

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

請將 `registeredRoot` 指定為絕對實體組態目錄，並將 `apps` 指定為包含靜態酬載在內的完整產物別名清單。每個角色都需要各自的 `release`、`manifestSha256`、`storeRoot` 與 `sourceRoot`。請使用已發行的資訊清單位元組，以及與已註冊專案具備相同組態前綴的乾淨原始碼檢出（checkout）。

比對不一致可用於辨識未記錄的檔案、缺失的原始碼或已變更的校驗碼。請保留原始清冊並調查受影響的角色。`reviewHistoricalMigrationScope` 可針對受支援的封裝工具說明歷史產生者邊界，但其本身不授予任何部署權限。

同一個 `@omnitron-dev/omnitron/recovery-review` 進入點也匯出了離線驗證期間使用的處理常式復原與轉錄驗證輔助函式：

- `prepareHandlerRecovery(request)` 與 `stageHandlerRecoveryInputs(request, staging)` 會跨這三個角色驗證並暫存處理常式變更輸入。
- `reviewHandlerRecovery(request, proof)` 會比對已暫存的復原計畫與擷取到的重播證據（`HandlerReplayEvidence`）。
- `reviewEsbuildInputs(request)` 會跨版本產物驗證已鎖定的 esbuild 設定檔輸入（`EsbuildProfile`、`EsbuildPins`）。
- `verifyRecoveryTranscript(input)` 會將記錄的復原轉錄內容與預期的驗證結果（`RecoveryQualificationExpected`）進行驗證比對。

即使原始碼檢視成功，仍存在資料相容性的問題。請在隔離的 QA 環境中執行復原驗證 Pipeline，測試新的寫入操作，並使用該回退版本檢查這些資料列。請保存成功的執行 ID 與探測提交（`probeCommit` 在 Console 與 `reviewedDeploymentRecovery` 中皆接受完整的小寫 40 字元 SHA-1 或 64 字元 SHA-256 Git OID）。請參閱[版本證據需求](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/README.md#check-three-issued-releases-offline)。

## 經審查的增量 PostgreSQL 遷移與資料擁有者 {#reviewed-additive-postgres-migrations}

一般的 `preserve` 與 `seamless` 部署檢查會拒絕在遷移歷史中新增項目。若要在不可變的現行使用中版本 **A**（incumbent）、已準備的候選版本 **B**，以及另一個獨立準備的回退版本 **C**（與 B 共用遷移歷史與靜態檔案，且能處理 B 所寫入的資料）之間套用經審查的增量 PostgreSQL 遷移，請將 `pnpm exec xec migrate-release` 與接收端主機上獨立安裝的 PostgreSQL 資料擁有者（data owner）搭配使用。

### 先決條件 {#reviewed-additive-prerequisites}

- 分離的應用程式與遷移資料庫登入帳號，且對所有寫入端具備外部控制權。
- 控制器上已驗證的還原點與稽核儲存空間。
- 在登錄（enrollment）前，由經審查的 Pipeline 定義產生並經過檢查的隔離完整及中斷 QA 預演證據（包含重播）。
- 現有部署在明確登錄之前會維持其目前的遷移原則；CLI 無法在主機上註冊資料擁有者。

### 操作人員工作流程 {#reviewed-additive-workflow}

1. **暫存相同 SDK 的回退版本（需要時）：** 使用 `pnpm exec xec recovery-handlers --dry-run`（接著使用 `--review <digest>`），針對提交 B 將經審查的 TypeScript 處理常式替換項目暫存至私有 Git 參照（`refs/omnitron/recovery/handlers-<review>`），以 `xec recovery-export` 匯出，再以 `xec recovery-issue` 發行。請使用來自 `@omnitron-dev/omnitron/recovery-review` 的 `reviewRegistryCliRelease` 獨立驗證現行版本的歷史遷移程式。
2. **驗證版本集合：** `pnpm exec xec migrate-release plan` 會為版本 A、B、C 以及 protocol-3 探測提交寫入一份手動 Pipeline 定義（若使用處理常式差異，請在 `plan`、`enrollment`、`review` 與 `apply` 之間一致地加上 `--approval` 與 `--approval-sha256`）。
3. **匯出並比對登錄輸入：** 在 QA Pipeline 成功後，於繫結主機的資料擁有者之前，`pnpm exec xec migrate-release enrollment` 會匯出驗證摘要與擁有者指紋（`deploymentAuthorized: false`）。
4. **審查與套用：** 執行 `pnpm exec xec migrate-release review`，檢視回傳的 `digest`，接著使用 `--review <digest>` 與一個全新的小寫 `--operation-id <uuid>` 執行 `pnpm exec xec migrate-release apply`。

| 處置結果 | 意義 |
| --- | --- |
| `accepted` | 候選版本 B 已通過驗證與穩定就緒檢查（連續 `3` 個健康時間窗）。 |
| `returned` | 現行版本 A 已在原始已驗證的結構描述上恢復運作，或回退版本 C 已在推進後的結構描述上通過驗證。 |
| `cancelled` | 初始寫入端隔離圍欄遭拒，且附帶無變更證明。 |
| `held` | 不存在經證實的下一步動作；請保留預約並透過 `xec migrate-release status --operation-id <uuid>` 進行檢查。 |

### 資料擁有者 API — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` 匯出了由已登錄接收端使用的主機端 PostgreSQL 資料擁有者基本元件（`OmnitronPreservedDataOwner`，透過位於 `$OMNITRON_HOME/migration-owner/owner.sock` 下的私有 `0600` Unix socket 通訊）：

| 匯出項目 | 職責 |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | 將已核准的 `MigrationContext`（`qualification`、`layout`）、作業 UUID、`MigrationDataHost` 與 `PostgresMigrationStore` 繫結至本機已驗證的 Netron 擁有者 socket |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | 跨資料庫隔離 PostgreSQL 寫入端角色並讀取屏障狀態 |
| `PostgresMigrationStore` / `observePostgresMigration` | 持久化儲存命令回執、驗證按月分區，並觀察實體結構描述／歷史狀態 |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | 執行經審查的保留遷移轉換並計算標準 SHA-256 審查摘要 |
| `reviewRegistryCliRelease` | 依據原始碼、SDK 與 lockfile 鎖定版本驗證由歷史登錄檔發行的遷移程式（`RegistryCliReleaseRequest`） |

如需失敗模式、協調規則與復原邊界，請參閱[已安裝資料擁有者合約](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/PRESERVED-MIGRATIONS.md)。

## 程式化使用與職責邊界 {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` 是 CLI 的可重複使用作業層。它負責連線清理並回傳完整性資訊。直接執行器公開了 `up`、`upTo`、`down`、`reset`、`inspect`、`baseline` 與 `adoptChecksums`。`createMigrationRunnerWithPlugins` 在不變更執行引擎的情況下新增生命週期掛鉤。請在執行器目前的連線上使用 `migrationSqlClient(db)` 執行參數化 SQL。`loadMigrationFiles(directory)` 與相容性 CLI 共用 Node 檔案載入器，並保留明確匯出的校驗碼。`migrationLockKey(databaseName)` 會為啟動掛鉤重現該 CLI 的歷史鎖定識別；請在所有進入點之間維持相同的識別。

Kysera 仍可獨立安裝，並負責持久化機制。Titan 新增了 DI、連線生命週期與環境交易內容。Omnitron 新增了營運預設值、命令與診斷功能。應用程式負責結構描述變更與領域特定的資料轉換。Console 僅取用 RPC 結果；它沒有遷移引擎，也永遠不會擁有資料庫憑證。

如需復原與通知傳送相關資訊，請參閱[營運診斷](diagnostics.md)。

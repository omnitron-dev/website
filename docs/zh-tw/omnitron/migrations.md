---
id: "zh-tw/omnitron/migrations"
slug: "/zh-tw/docs/omnitron/migrations"
title: "資料庫遷移"
description: "透過共用的 Omnitron API 與 CLI 定義、檢查並執行資料庫遷移。"
locale: "zh-tw"
canonicalId: "omnitron/migrations"
canonicalSha256: "edef310be0c79c85"
---

# 資料庫遷移 {#database-migrations}

使用 `@omnitron-dev/omnitron/migration` 進行遷移定義、執行與檢查。`omnitron migrate` 使用相同的 API。應用程式不需要額外的 Kysera 相依套件或第二個遷移 CLI。

## 從單一組態開始 {#start-with-one-configuration}

安裝 Omnitron 與您的應用程式所使用的驅動程式。此 PostgreSQL 範例透過精簡的配接器借用連線池；它不會初始化 Titan DI，也不會啟動守護行程。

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

`--config path/to/config.ts` 用於選擇另一個組態。預設命令為 `status`；檢查操作絕不會套用遷移。`--daemon` 明確選擇守護行程的登錄檔與資料庫，且無法與 `--config` 並用。`--to NAME` 會套用包含該名稱在內的前綴；`--steps N` 僅適用於 `down`。無效或衝突的引數會在開啟資料庫前即失敗。

當定義變更、檔案遺失**或出現未知驗證碼**時，`verify` 會以結束代碼 2 結束。成功的操作會以 0 結束；其他失敗則會使用非零結束代碼，並包含原因與復原指引。JSON 輸出採用標準的 Omnitron `{ ok, data }` / `{ ok: false, error, diagnostic }` 合約。

直接透過 CLI 寫入遷移需要獨立生命週期權限。在已納管的控制器上，請使用[後端結構描述計畫](./cli.md#backend-replacement)來進行守護行程的結構描述變更。對於提供套件遷移腳本的獨立生態系統，`omnitron infra migrate --dry-run` 會依相依順序條列出解析後的套件。

## 保證與限制 {#guarantees-and-limits}

| 機制 | 行為 |
| --- | --- |
| 執行 | Kysera 擁有單一引擎，包含 CLI 與 Titan 相容性 API |
| PostgreSQL 鎖定 | 由單一釘選的連線持有諮詢鎖並執行遷移；單一連線的連線池即可運作 |
| 預設不可分割性 | 每個遷移主體、歷史記錄列與驗證碼會一併提交 |
| 批次不可分割性 | `transactionMode: 'batch'` 會將整個操作一併提交；需要交易支援且在發生錯誤時停止 |
| 檢查 | `status`、`inspect` 與試執行不會建立資料表或採用歷史記錄 |
| 完整性 | SQL 定義具有內容摘要；任意回呼函式必須提供穩定的 `checksum` |
| 回滾 | 若遺失定義或遺失 `down` 處理函式，會在任何回滾開始前拒絕整個計畫 |
| 重試 | 在發生不明確的連線失敗後不進行盲目重試；應先檢查持久化的歷史記錄 |
| 清理 | 命令會關閉其擁有的連線，並保留操作失敗與清理失敗的資訊 |

新的守護行程 PostgreSQL 與本機 SQLite 遷移執行會透過同一個引擎記錄驗證碼。較舊的程序式守護行程定義帶有宣告的 SHA-256 原始碼摘要，並在 CI 中與其不可變的原始碼檔案進行比對檢查；轉譯與安裝路徑不會改變這些摘要。新的 SQL 定義則使用 `defineSqlMigration`，直接從 SQL 衍生其摘要。

全新的資料庫必須能依序通過 `omnitron --json migrate up --daemon` 與 `omnitron --json migrate verify --daemon`。沒有驗證碼的較舊日誌列會維持 `unverified` 狀態：無論是檢查或再次執行 `up`，都不會捏造歷史完整性或替換已記錄的執行時間。加入驗證碼宣告不會重寫既有的遷移主體與歷史記錄。使用這些宣告來更新守護行程時，需要支援[已檢查的中繼資料轉換](./backend-handoff.md#checksum-metadata-on-existing-migrations)的守護者（guardian）。候選 CLI 會在變更生命週期狀態前通報較舊的守護者；這與套用結構描述遷移或採用歷史雜湊值是分開的。

PostgreSQL 與 SQLite 支援交易式結構描述變更。MySQL 的 DDL 可能會隱含提交，因此批次模式會拒絕 MySQL。SQLite 沒有跨程序諮詢鎖：並行寫入者可能會因忙碌錯誤而失敗。請將部署序列化，並明確處理該失敗。擁有驅動程式連線池的程序必須觀察其非同步錯誤事件，以及遭拒絕的查詢 Promise。

批次模式接收根資料庫控制代碼，而非呼叫端擁有的交易。外掛程式完成鉤子會在批次提交後執行。`MigrationHookError.applied` 表示即使其觀察者失敗，資料庫變更仍已提交：請勿重新執行遷移主體來修復觀察者。

## 採用既有應用程式 {#adopt-an-existing-application}

保留已部署的日誌、版本名稱、驗證碼編碼與鎖定身分。請勿建立第二個日誌，也不要根據資料表是否存在來推斷是否已執行。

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

文字鎖定身分使用 PostgreSQL `hashtext`，與先前使用 `pg_advisory_xact_lock(hashtext(...))` 的應用程式相容。在滾動式部署期間，請保持該身分不變。新的應用程式會使用內嵌驗證碼與單調遞增的 `execution_order`；既有的日誌必須明確選擇採用其實際的配置方式。若請求的排序資料行不存在，配接器將會拒絕。PostgreSQL 的歷史記錄查詢會依循連線的 `search_path`；明確指定 `schema` 則會將日誌釘選至該結構描述。設定的驗證碼附屬表（sidecar）只會在寫入時建立；檢查操作絕不會建立它。自訂的 `MigrationHistory` 方法可支援既有的儲存限制，而無須重新實作執行、交易或鎖定機制。

沒有驗證碼的歷史記錄列屬於**未驗證（unverified）**狀態，而非原始碼未變更的證明。在檢閱已套用的成品後，請使用執行器明確的 `adoptChecksums()` 或 `baseline(names)` API。兩者皆會取得遷移鎖定；且兩者都不會覆寫既有的摘要。基準線（baseline）會記錄執行狀態而不執行遷移主體，因此需要有證據證明結構描述已經相符。

`createHardenedRunner` 與 `runMigrationCli` 為既有的部署保留了先前的 Titan 日誌、鎖定與函式原始碼驗證碼格式。其首次使用即信任（trust-on-first-use）與回滾偏移（rollback-drift）行為仍作為相容性政策保留；新的應用程式應使用 `createMigrationRunner`。舊版錯誤建構函式匯出為 `LegacyMigrationLockError` 與 `LegacyMigrationChecksumError`。

## 堆疊擁有的遷移 {#stack-owned-migrations}

資料庫相依性並不代表授權結構描述變更。請透過其應用程式別名宣告一個遷移擁有者；資料庫名稱與套件目錄可以不同：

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

單一繫結可以是一個物件，而非陣列。`MigrationBinding` 型別匯出自 `@omnitron-dev/omnitron`。每個模組都會匯出如上所示的既有 `defineMigrationConfig`。其歷史記錄配接器、驗證碼編碼與鎖定仍保持獨立；陣列指定的是執行順序，而非合併的日誌。

`config` 是相對於應用程式宣告的 `cwd`。一般的套件建置必須在其編譯後的承載（payload）內發出 `releaseConfig`。選定的本機發行版與遠端部署會使用該已驗證成品中的確切成員。若成員遺失、變更或逸出邊界，將會拒絕執行；匯入的別名會保留其產生者的套件。不會退回到原始碼簽出（source checkout）或另一個遷移器。

相同的正規化計畫會驅動本機啟動、遠端部署與診斷。在佈建之前，本機堆疊會驗證擁有權、路徑與解析後的連線目的地。在第一次遷移連線之前，每個組態都會在隔離的子程序中被匯入並解析其定義。定義工廠函式只能載入定義；`connect()` 負責建立連線。接著執行會使用來自應用程式自身 SDK 的 `executeMigrationOperation`。SQL 與連線回呼在執行時期仍可能失敗；預檢並不能證明遷移一定會成功。

組態會接收完整的解析後 `DATABASE_URL`，包含 TLS 與工作階段選項。資料庫路徑必須與宣告的資料庫相符。查詢選項無法替換 URL 的主機、連接埠、資料庫或認證資訊。若同一個解析後的目的地存在衝突的擁有者，該計畫將遭拒絕。受管理的保管庫（vault）解析仍屬於堆疊既有環境合約的一部分；機密資訊絕不會作為命令引數傳遞。

遷移準備階段會在選擇遷移擁有者之前，針對堆疊中的每個應用程式驗證 `settings.appEnv`。非遷移應用程式可以擁有自己的環境覆寫設定；未知的應用程式名稱仍會導致計畫遭拒絕。每個選定的遷移器只會接收其自身解析後的應用程式環境（包含受管理的機密資訊），而非其他堆疊成員的環境。

所有請求的程式都會在執行任何程式之前完成準備。失敗的遷移會阻擋候選應用程式的啟用，且中斷的遷移絕不會自動重試。先前已提交的登錄檔仍保持已提交狀態：跨登錄檔或跨資料庫沒有全域交易。在決定如何繼續之前，請先使用相容的結構描述變更、備份以及 `status`/`verify`。

遠端堆疊上的明確遷移擁有者必須佔據單一明確無誤的節點，且在消費者之前進行處理。若多個擁有者分散於不同節點，會在佈建前遭拒絕：目前的部署路徑沒有全域遷移屏障（global migration barrier）。複寫的應用程式不會被靜默縮減為任意的遷移擁有者。

### 既有腳本 {#existing-scripts}

`migrate: true` 會保留慣例上的 `src/database/migrate.ts` → `dist/database/migrate.js` 程式，並以資料庫名稱作為其應用程式別名。針對此相容性寫法，省略或設為根目錄的 `cwd` 會保留 `apps/<database>`；其他已宣告的 `cwd` 則具有優先權。該腳本會接收 `DATABASE_URL` 以及原始產生者帶有應用程式前綴的連線欄位。此舊版合約無法保留 URL 查詢選項，並會拒絕這些選項，而非捨棄 TLS 或路由設定。從未控制執行的 `migrationDir` 會遭拒絕，並附上宣告明確繫結的補救建議。

未設定或設為 false 的選擇加入（opt-in）代表不進行遷移。遠端節點不再從 `DATABASE_URL` 或慣例腳本的存在與否來推斷權限。舊版布林繫結描述的是每個節點的本機資料庫；針對共用資料庫，請使用明確的擁有者。非擁有者節點的配置絕不會佈建或遷移其控制器的服務。

### 預覽與診斷 {#preview-and-diagnosis}

對於已登錄的堆疊，遷移會透過守護行程的 `OmnitronProject` 檢閱與執行合約（`reviewStackMigrations`、`migrateStack`、`getStackMigration`）執行：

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

加上 `--release <id> --ledger <file>`（每個遷移程式最多 512 KiB 的有序 JSON 陣列）會透過 `OmnitronProject.reviewReleaseMigrations` 與 `migrateRelease` 路由，針對保留的 PostgreSQL 繫結驗證每個程式總帳（ledger），檢閱最多一個唯讀閘道掛載變更（`gatewayTransition`、`activationAuthorized: false`），在應用程式關閉*之前*回報作用中的資源衝突（並在執行前立即重新檢查），且僅在可證實已退役的 PostgreSQL 容器（`retiredBackup`）上准許經檢閱的未知傾印（unknown-dump）略過。

不帶 `--dry-run`、`--status`，或同時不帶 `--review <sha256>` 與 `--request-id <uuid>` 的單純 `omnitron infra migrate --stack <project>/<stack>` 命令，會在開啟任何資料庫連線前即遭拒絕。重複使用既有的 `--request-id` 絕不會重播遷移；請改用 `--status <uuid>` 檢查其狀態。選用的 `[app]` 可將檢閱或執行範圍縮小至單一應用程式別名。每當收據的 `state` 不是 `succeeded` 時，`--status` 都會以非零代碼結束。

在沒有 `--stack` 的情況下，於未登錄堆疊遷移政策的獨立生態系統上，`omnitron infra migrate [app] [--dry-run]` 會解析帶有 `migrate` 腳本的工作區套件，並依相依順序為每個套件執行一次 `pnpm run migrate`。明確的 `migrate: false` 政策絕不會退回執行工作區腳本。

Console 與 CLI 堆疊診斷會顯示擁有者與程式可用性，而無須執行組態或開啟資料庫連線。資料庫存取、結構描述相容性與遷移完成狀態仍屬於各自獨立的證據。執行時期工作者（worker）應透過唯讀執行器 API 檢查其所需的結構描述，而不是在啟動時套用 DDL。

## 在首次寫入前檢查回退版本 {#post-write-recovery}

假設新版本新增了一個欄位並開始寫入該欄位。先前執行的應用程式可能無法再解析已儲存的資料列。在排定演練之前，請先審查三個已發行的版本。

| 角色 | 問題 |
| --- | --- |
| `incumbent` | 目前由哪個版本處理流量？ |
| `candidate` | 擬議的版本新增了哪些遷移檔案？ |
| `recovery` | 寫入開始後，哪個回退版本可以保留該歷史紀錄？ |

伺服器端進入點 `@omnitron-dev/omnitron/recovery-review` 會讀取本機 Git 原始碼、清單（manifest）與封存檔。此輔助函式會回傳要在 QA 中檢查的遷移路徑。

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

將 `registeredRoot` 指定為實體組態目錄的絕對路徑，並將 `apps` 指定為包含靜態酬載在內的完整成品別名清單。每個角色都需要各自的 `release`、`manifestSha256`、`storeRoot` 與 `sourceRoot`。請使用已發行的清單位元組，以及與已註冊專案具有相同組態前綴的乾淨原始碼簽出（checkout）。

若出現不相符的情況，可能代表有未記錄的檔案、缺少原始碼或總和檢查碼已變更。請保留原始清單並調查受影響的角色。`reviewHistoricalMigrationScope` 可以說明受支援打包器（packer）的歷史產生端邊界，但它並不授予部署權限。

同一個 `@omnitron-dev/omnitron/recovery-review` 進入點也匯出了在離線資格驗證期間使用的處理常式復原與轉錄驗證輔助函式：

- `prepareHandlerRecovery(request)` 與 `stageHandlerRecoveryInputs(request, staging)`
  會跨三個角色驗證並暫存（stage）處理常式變更輸入。
- `reviewHandlerRecovery(request, proof)` 會根據擷取的重播證據（`HandlerReplayEvidence`）
  檢查暫存的復原計畫。
- `reviewEsbuildInputs(request)` 會跨版本成品驗證釘選的 esbuild 設定檔輸入
  （`EsbuildProfile`、`EsbuildPins`）。
- `verifyRecoveryTranscript(input)` 會根據預期的資格驗證結果（`RecoveryQualificationExpected`）
  驗證已記錄的復原轉錄。

即使原始碼審查通過，仍存在資料相容性的問題。請在隔離的 QA 環境中執行復原資格驗證
Pipeline，演練新的寫入作業，並以回退版本檢查這些資料列。保留成功的執行 ID 與探測提交（probe commit）。
請參閱[版本證據需求](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/README.md#check-three-issued-releases-offline)。

## 經審查的新增型 PostgreSQL 遷移與資料擁有者 {#reviewed-additive-postgres-migrations}

一般的 `preserve` 與 `seamless` 部署檢查會拒絕在遷移歷史中新增項目。若要跨不可變的現行版本 **A**（incumbent）、已備妥的候選版本 **B** 以及獨立且已備妥的回退版本 **C**（與 B 共用遷移歷史與靜態檔案，同時能處理 B 所寫入的資料）套用經審查的新增型 PostgreSQL 遷移，請將 `pnpm exec xec migrate-release` 與接收端上獨立安裝的 PostgreSQL 資料擁有者（data owner）搭配使用。

### 先決條件 {#reviewed-additive-prerequisites}

- 分離的應用程式與遷移資料庫登入帳號，且具備對所有寫入端的外部控制能力。
- 控制器上已驗證的還原點與稽核儲存空間。
- 由經審查的 Pipeline 定義所產生、並在納管（enrollment）前完成檢查的隔離式完整與中斷 QA 演練證據（包含重播）。
- 現有部署在明確納管前會維持其目前的遷移原則；CLI 無法在主機上註冊資料擁有者。

### 操作人員工作流程 {#reviewed-additive-workflow}

1. **暫存相同 SDK 的回退版本（需要時）：** 使用
   `pnpm exec xec recovery-handlers --dry-run`（接著使用 `--review <digest>`），將針對提交 B 的已審查 TypeScript 處理常式替換暫存至私有 Git 參照（`refs/omnitron/recovery/handlers-<review>`），透過 `xec recovery-export` 匯出，並使用 `xec recovery-issue` 發行。使用來自 `@omnitron-dev/omnitron/recovery-review` 的 `reviewRegistryCliRelease` 獨立驗證現行版本的歷史遷移程式。
2. **驗證版本組合資格：** `pnpm exec xec migrate-release plan` 會為版本 A、B、C 以及 protocol-3 探測提交寫入手動 Pipeline 定義（當使用處理常式差異時，請在 `plan`、`enrollment`、`review` 與 `apply` 中一致地加上 `--approval` 與 `--approval-sha256`）。
3. **匯出並比對納管輸入：** 在 QA Pipeline 成功後，於繫結主機的資料擁有者之前，執行 `pnpm exec xec migrate-release enrollment` 以匯出資格驗證摘要（digest）與擁有者指紋（`deploymentAuthorized: false`）。
4. **審查並套用：** 執行 `pnpm exec xec migrate-release review`，檢視回傳的 `digest`，接著搭配 `--review <digest>` 與全新的小寫 `--operation-id <uuid>` 執行 `pnpm exec xec migrate-release apply`。

| 處置結果 | 意義 |
| --- | --- |
| `accepted` | 候選版本 B 已通過驗證與穩定就緒檢查（連續 `3` 個健康時間窗）。 |
| `returned` | 現行版本 A 已在原本經驗證的結構描述上恢復運作，或回退版本 C 已在推進後的結構描述上通過驗證。 |
| `cancelled` | 初始寫入端圍欄（writer fence）遭拒，且具備未發生變更的證明。 |
| `held` | 不存在經證實的下一步動作；請保留預約並透過 `xec migrate-release status --operation-id <uuid>` 進行檢查。 |

### 資料擁有者 API — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` 匯出了由已納管接收端使用的主機端 PostgreSQL 資料擁有者基本元件（透過 `$OMNITRON_HOME/migration-owner/owner.sock` 下的私有 `0600` Unix socket 提供 `OmnitronPreservedDataOwner`）：

| 匯出項目 | 職責 |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | 將核准的 `MigrationContext`（`qualification`、`layout`）、作業 UUID、`MigrationDataHost` 與 `PostgresMigrationStore` 繫結至本機經驗證的 Netron 擁有者 socket |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | 跨資料庫圍堵 PostgreSQL 寫入端角色並讀取屏障（barrier）狀態 |
| `PostgresMigrationStore` / `observePostgresMigration` | 持久化儲存命令收據、驗證每月資料分區並觀察實體結構描述／歷史紀錄狀態 |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | 執行經審查的保留型遷移轉換並計算標準 SHA-256 審查摘要 |
| `reviewRegistryCliRelease` | 根據原始碼、SDK 與鎖定檔釘選（`RegistryCliReleaseRequest`）驗證歷史登錄檔發行的遷移程式 |

有關失敗模式、協調規則與復原邊界，請參閱[已安裝資料擁有者合約](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/PRESERVED-MIGRATIONS.md)。

## 程式化使用與職責邊界 {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` 是 CLI 的可重複使用作業層，負責連線清理並回傳完整性資訊。直接執行器（direct runner）提供 `up`、`upTo`、`down`、`reset`、`inspect`、`baseline` 與 `adoptChecksums`。`createMigrationRunnerWithPlugins` 會在不改變執行引擎的情況下新增生命週期勾點（lifecycle hook）。請使用 `migrationSqlClient(db)` 在執行器目前的連線執行參數化 SQL。`loadMigrationFiles(directory)` 與相容性 CLI 共用 Node 檔案載入器，並保留明確匯出的總和檢查碼。`migrationLockKey(databaseName)` 會重現該 CLI 用於啟動勾點的歷史鎖定識別身分；請在所有進入點之間維持相同的識別身分。

Kysera 仍可獨立安裝並負責持久化機制。Titan 新增了相依性注入（DI）、連線生命週期與環境交易內容（ambient transaction context）。Omnitron 則新增營運預設值、命令與診斷功能。應用程式負責結構描述變更與領域特定的資料轉換。Console 僅取用 RPC 結果；它本身沒有遷移引擎，也絕不持有資料庫認證資訊。

有關復原與通知傳遞，請參閱[營運診斷](diagnostics.md)。

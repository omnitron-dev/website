---
id: "zh-tw/omnitron/migrations"
slug: "/zh-tw/docs/omnitron/migrations"
title: "資料庫遷移"
description: "透過共用的 Omnitron API 與 CLI 定義、檢查並執行資料庫遷移。"
locale: "zh-tw"
canonicalId: "omnitron/migrations"
canonicalSha256: "762a339a356e5260"
---

# 資料庫遷移 {#database-migrations}

使用 `@omnitron-dev/omnitron/migration` 來進行遷移定義、執行與檢查。`omnitron migrate` 使用的正是同一套 API。應用程式不需要額外的 Kysera 相依套件，也不需要第二套遷移 CLI。

## 從單一設定開始 {#start-with-one-configuration}

安裝 Omnitron 與您的應用程式所使用的驅動程式。以下 PostgreSQL 範例透過精簡的介面卡借用連線池；它不會初始化 Titan DI 或啟動常駐程式。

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

`--config path/to/config.ts` 用於選擇其他設定檔。預設指令為 `status`；檢查操作絕對不會套用遷移。`--daemon` 會明確選取常駐程式的登錄檔與資料庫，且不可與 `--config` 同時使用。`--to NAME` 會套用包含該名稱在內的前置遷移項目；`--steps N` 僅適用於 `down`。無效或相互衝突的引數會在開啟資料庫之前即失敗。

當出現定義變更、檔案遺失**或未知的總和檢查碼**時，`verify` 會以結束代碼 2 結束。成功的操作會以 0 結束；其他失敗則會使用非零結束代碼，並包含原因說明與復原指引。JSON 輸出採用標準的 Omnitron `{ ok, data }` / `{ ok: false, error, diagnostic }` 合約格式。

直接透過 CLI 執行遷移寫入需要獨立的生命週期權限。在已註冊的控制器上，請使用[後端結構描述計畫](./cli.md#backend-replacement)來進行常駐程式的結構描述變更。對於提供套件遷移腳本的獨立生態系統，`omnitron infra migrate --dry-run` 會依相依性順序列出已解析的套件。

## 保證與限制 {#guarantees-and-limits}

| 機制 | 行為 |
| --- | --- |
| 執行 | 由 Kysera 負責單一執行引擎，包含 CLI 與 Titan 相容性 API |
| PostgreSQL 鎖定 | 由單一固定連線持有諮詢鎖並執行遷移；單一連線的連線池即可運作 |
| 預設不可分割性 | 每個遷移主體、歷史紀錄列與總和檢查碼會一同提交 |
| 批次不可分割性 | `transactionMode: 'batch'` 會將整個操作一同提交；需要支援交易並在發生錯誤時停止 |
| 檢查 | `status`、`inspect` 與試執行不會建立資料表或納管歷史紀錄 |
| 完整性 | SQL 定義具備內容摘要；任意回呼函式必須提供穩定的 `checksum` |
| 回滾 | 若缺少定義或缺少 `down` 處理常式，會在執行任何回滾前拒絕整個計畫 |
| 重試 | 在發生不明確的連線失敗後不會盲目重試；會先檢查持久化歷史紀錄 |
| 清理 | 指令會關閉其擁有的連線，並同時保留操作失敗與清理失敗的資訊 |

新的常駐程式 PostgreSQL 與本地 SQLite 遷移執行會透過該相同引擎記錄總和檢查碼。較舊的程序式常駐程式定義帶有宣告的 SHA-256 原始碼摘要，並在 CI 中針對其不可變的原始碼檔案進行檢查；轉譯與安裝路徑不會改變這些摘要。新的 SQL 定義會使用 `defineSqlMigration` 直接從 SQL 推導出摘要。

全新的資料庫必須能通過 `omnitron --json migrate up --daemon` 接著執行 `omnitron --json migrate verify --daemon`。沒有總和檢查碼的較舊日誌列會保持 `unverified` 狀態：無論是檢查或是另一次 `up` 都不會憑空捏造歷史完整性或取代已記錄的執行時間。新增總和檢查碼宣告不會重寫既有的遷移主體與歷史紀錄。使用這些宣告來更新常駐程式，需要支援[已檢查的中繼資料轉換](./backend-handoff.md#checksum-metadata-on-existing-migrations)的守護程式。候選 CLI 會在變更生命週期狀態前先回報較舊的守護程式；這與套用結構描述遷移或納管歷史雜湊值是分開的。

PostgreSQL 與 SQLite 支援交易式的結構描述變更。MySQL 的 DDL 可能會隱含提交，因此批次模式會拒絕 MySQL。SQLite 沒有跨程序的諮詢鎖：並行寫入者可能會因忙碌錯誤而失敗。請序列化部署作業並明確處理該失敗狀況。擁有驅動程式連線池的程序必須同時觀察其非同步錯誤事件以及被拒絕的查詢 Promise。

批次模式接受根資料庫控制代碼，而非呼叫端擁有的交易。外掛完成掛鉤會在批次提交後執行。`MigrationHookError.applied` 表示即使觀察者失敗，資料庫變更也已提交：請勿為了修復觀察者而重新執行遷移主體。

## 納管既有應用程式 {#adopt-an-existing-application}

保留已部署的日誌、版本名稱、總和檢查碼編碼以及鎖定識別。請勿建立第二個日誌，也不要根據資料表是否存在來推斷執行狀態。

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

文字鎖定識別使用 PostgreSQL 的 `hashtext`，與先前使用 `pg_advisory_xact_lock(hashtext(...))` 的應用程式相容。在滾動式部署期間請保持該識別不變。新的應用程式會使用內嵌總和檢查碼與單調遞增的 `execution_order`；既有的日誌必須主動選擇符合其實際配置的設定。介面卡會拒絕不存在的排序欄位要求。PostgreSQL 的歷史紀錄查詢會遵循連線的 `search_path`；明確指定 `schema` 則會將日誌固定在該結構描述中。已設定的總和檢查碼輔助表只會在寫入時建立；檢查操作絕對不會建立它。自訂的 `MigrationHistory` 方法可支援既有的儲存限制，而無須重新實作執行、交易或鎖定邏輯。

沒有總和檢查碼的歷史紀錄列屬於**未驗證（unverified）**，而非原始碼未變更的證明。在檢視已套用的構件後，請使用執行器明確提供的 `adoptChecksums()` 或 `baseline(names)` API。兩者皆會取得遷移鎖定，且都不會覆寫既有的摘要。基準線會在不執行遷移主體的情況下記錄執行狀態，因此需要有證據顯示結構描述已經相符。

`createHardenedRunner` 與 `runMigrationCli` 為既有部署保留了先前的 Titan 日誌、鎖定與函式原始碼總和檢查碼格式。其首次使用時信任與回滾飄移行為仍屬於相容性策略；新的應用程式應改用 `createMigrationRunner`。舊版錯誤建構函式匯出為 `LegacyMigrationLockError` 與 `LegacyMigrationChecksumError`。

## 由堆疊擁有的遷移 {#stack-owned-migrations}

資料庫相依性並不代表擁有結構描述變更的權限。請依應用程式別名宣告單一遷移擁有者；資料庫名稱與套件目錄可以不同：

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

單一繫結可以是物件而非陣列。`MigrationBinding` 型別匯出自 `@omnitron-dev/omnitron`。每個模組會匯出如上所示的既有 `defineMigrationConfig`。其歷史介面卡、總和檢查碼編碼與鎖定仍各自獨立；陣列指定的是執行順序，而非合併的日誌。

`config` 是相對於應用程式宣告的 `cwd`。一般的套件建置必須在其編譯後的裝載內容內發出 `releaseConfig`。選定的本地發行版本與遠端部署都會使用該已驗證構件中的確切成員。若成員遺失、已變更或越界，將會拒絕執行；匯入的別名會保留其生產者的套件。系統不會退回使用原始碼簽出或其他遷移器。

相同的正規化計畫會驅動本地啟動、遠端部署與診斷。在佈建之前，本地堆疊會驗證擁有權、路徑與已解析的連線目的地。在首次遷移連線之前，每個設定都會在隔離的子程序中被匯入並解析其定義。定義工廠函式必須只載入定義；`connect()` 負責連線的建立。執行時接著會使用應用程式自身 SDK 的 `executeMigrationOperation`。SQL 與連線回呼函式在執行時期仍可能失敗；事前檢查並非遷移一定會成功的保證。

設定會接收完整且已解析的 `DATABASE_URL`，包含 TLS 與工作階段選項。資料庫路徑必須與宣告的資料庫相符。查詢選項不可替換 URL 中的主機、連接埠、資料庫或憑證。若同一個已解析目的地出現相互衝突的擁有者，該計畫會被拒絕。託管保存庫解析仍是堆疊既有環境合約的一部分；密鑰絕對不會作為指令引數傳遞。

遷移準備作業會在選取遷移擁有者之前，針對堆疊中的每個應用程式驗證 `settings.appEnv`。非遷移應用程式可以擁有自己的環境覆寫設定；但未知的應用程式名稱仍會導致計畫被拒絕。每個被選定的遷移器只會收到其自身已解析的應用程式環境（包含託管密鑰），而不會收到其他堆疊成員的環境。

所有請求的程式都會在執行任何程式之前完成準備。失敗的遷移會阻擋候選應用程式啟用，且中斷的遷移絕對不會自動重試。先前已提交的登錄檔會保持已提交狀態：跨登錄檔或跨資料庫不存在全域交易。在決定如何繼續之前，請先使用相容的結構描述變更、備份以及 `status`/`verify`。

遠端堆疊上明確指定的遷移擁有者必須位於單一且無歧義的節點上，並在使用者之前處理。若多個擁有者分散於不同節點，會在佈建前遭到拒絕：目前的部署路徑沒有全域遷移屏障。複寫的應用程式不會被靜默縮減為任意的遷移擁有者。

### 既有腳本 {#existing-scripts}

`migrate: true` 會保留慣例的 `src/database/migrate.ts` → `dist/database/migrate.js` 程式，並以資料庫名稱作為其應用程式別名。在此相容性寫法中，省略或設為根目錄的 `cwd` 會保留 `apps/<database>`；其他明確宣告的 `cwd` 則會優先採用。該腳本會接收 `DATABASE_URL` 以及原生產者以應用程式為前綴的連線欄位。此舊版合約無法保留 URL 查詢選項，且會直接拒絕它們，而非捨棄 TLS 或路由設定。從未控制執行的 `migrationDir` 會遭到拒絕，並提示改為宣告明確繫結的修正方式。

未設定或設為 false 的選擇性加入表示不執行遷移。遠端節點不再根據 `DATABASE_URL` 或慣例腳本的存在來推斷權限。舊版布林繫結描述的是每個節點的本地資料庫；對於共用資料庫，請使用明確的擁有者。非擁有者節點的配置絕對不會佈建或遷移其控制器的服務。

### 預覽與診斷 {#preview-and-diagnosis}

對於已註冊的堆疊，遷移會透過常駐程式的 `OmnitronProject` 檢閱與執行合約（`reviewStackMigrations`、`migrateStack`、`getStackMigration`）來執行：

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

單獨執行 `omnitron infra migrate --stack <project>/<stack>` 而未加上 `--dry-run`、`--status`，或同時提供 `--review <sha256>` 與 `--request-id <uuid>`，會在開啟任何資料庫連線之前遭到拒絕。重複使用既有的 `--request-id` 絕對不會重播遷移；請改用 `--status <uuid>` 檢查其狀態。選填的 `[app]` 可將檢閱或執行範圍縮小至單一應用程式別名。只要回執的 `state` 不是 `succeeded`，`--status` 就會以非零狀態結束。

若未使用 `--stack`，在沒有已註冊堆疊遷移策略的獨立生態系統上，`omnitron infra migrate [app] [--dry-run]` 會解析具有 `migrate` 腳本的工作區套件，並依相依性順序為每個套件執行一次 `pnpm run migrate`。明確的 `migrate: false` 策略絕對不會落回工作區腳本。

Console 與 CLI 的堆疊診斷會顯示擁有者與程式可用性，而不會執行設定或開啟資料庫連線。資料庫存取權限、結構描述相容性與遷移完成狀態仍然是彼此獨立的證據。執行時期工作程序應透過唯讀的執行器 API 來檢查其所需的結構描述，而非在啟動時套用 DDL。

## 在首次寫入前檢查回退版本 {#post-write-recovery}

假設新版本新增了一個欄位並開始寫入資料，先前執行的應用程式可能就無法再理解已儲存的資料列。在安排演練之前，請先審查三個已發行的版本。

| 角色 | 問題 |
| --- | --- |
| `incumbent` | 目前提供流量服務的是哪個版本？ |
| `candidate` | 擬議的新版本新增了哪些遷移檔案？ |
| `recovery` | 寫入開始後，哪個回退版本能保留該歷程記錄？ |

伺服器端進入點 `@omnitron-dev/omnitron/recovery-review` 會讀取本機 Git 原始碼、資訊清單（manifest）與封存檔。這個輔助函式會回傳要在 QA 中檢視的遷移路徑。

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

將 `registeredRoot` 設為實體組態目錄的絕對路徑，並將 `apps` 設為包含靜態酬載（static payload）在內的完整構件別名清單。每個角色都需要各自的 `release`、`manifestSha256`、`storeRoot` 與 `sourceRoot`。請使用已發行資訊清單的位元組內容，以及與已註冊專案具備相同組態前綴的乾淨原始碼簽出（checkout）。

若出現不符情形，可用於辨識未記錄的檔案、缺少的原始碼或已變更的總和檢查碼。請保留原始清單並調查受影響的角色。`reviewHistoricalMigrationScope` 可為支援的打包工具說明歷史產生器邊界（producer boundary），但它並不授予任何部署權限。

同一個 `@omnitron-dev/omnitron/recovery-review` 進入點也匯出了在離線驗證（qualification）期間使用的處理常式復原（handler-recovery）與轉錄記錄（transcript）驗證輔助函式：

- `prepareHandlerRecovery(request)` 與 `stageHandlerRecoveryInputs(request, staging)` 會驗證並暫存跨越三個角色的處理常式變更輸入。
- `reviewHandlerRecovery(request, proof)` 會依據擷取到的重播證據（`HandlerReplayEvidence`）檢查已暫存的復原計畫。
- `reviewEsbuildInputs(request)` 會驗證跨版本構件中已釘選的 esbuild 設定檔輸入（`EsbuildProfile`、`EsbuildPins`）。
- `verifyRecoveryTranscript(input)` 會依據預期的驗證結果（`RecoveryQualificationExpected`）來驗證已記錄的復原轉錄記錄。

即使原始碼審查通過，資料相容性的問題依然存在。請在隔離的 QA 環境中執行復原驗證 Pipeline、實際執行新的寫入操作，並針對這些資料列檢查回退版本。請保留成功的執行 ID 與探測提交（probe commit）。詳情請參閱[版本證據需求](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/README.md#check-three-issued-releases-offline)。

## 程式化使用與職責邊界 {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` 是 CLI 的可重複使用操作層，負責管理連線清理並回傳完整性資訊。直接執行器（direct runner）公開了 `up`、`upTo`、`down`、`reset`、`inspect`、`baseline` 與 `adoptChecksums`。`createMigrationRunnerWithPlugins` 可在不改變執行引擎的情況下新增生命週期掛鉤（lifecycle hook）。請在執行器目前的連線上使用 `migrationSqlClient(db)` 來執行參數化 SQL。`loadMigrationFiles(directory)` 與相容性 CLI 共用 Node 檔案載入器，並保留明確匯出的總和檢查碼。`migrationLockKey(databaseName)` 會為啟動掛鉤重現該 CLI 的歷史鎖定識別碼；請在所有進入點之間維持相同的識別碼。

Kysera 仍可獨立安裝，並負責持久性機制。Titan 則加入了相依性注入（DI）、連線生命週期與環境交易內容（ambient transaction context）。Omnitron 加入了維運預設值、命令與診斷功能。應用程式本身負責結構描述變更與領域特定的資料轉換。Console 僅取用 RPC 結果；它沒有遷移引擎，也永遠不會擁有資料庫認證資訊。

關於復原與通知傳遞，請參閱[維運診斷](diagnostics.md)。

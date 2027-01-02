---
id: "zh/omnitron/migrations"
slug: "/zh/docs/omnitron/migrations"
title: "数据库迁移"
description: "通过共享的 Omnitron API 和 CLI 定义、检查与执行数据库迁移。"
locale: "zh"
canonicalId: "omnitron/migrations"
canonicalSha256: "6a498271297cea00"
---

# 数据库迁移 {#database-migrations}

使用 `@omnitron-dev/omnitron/migration` 进行迁移的定义、执行与检查。`omnitron migrate` 使用的正是同一套 API。应用无需单独引入 Kysera 依赖，也无需第二个迁移 CLI。

## 从单一配置开始 {#start-with-one-configuration}

安装 Omnitron 以及你的应用所使用的驱动。此 PostgreSQL 示例通过精简适配器借用连接池；它不会初始化 Titan DI，也不会启动守护进程。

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

`--config path/to/config.ts` 用于选择其他配置。默认命令为 `status`；检查操作绝不会应用迁移。`--daemon` 会显式选择守护进程的注册表和数据库，且不能与 `--config` 同时使用。`--to NAME` 用于应用包含目标在内的前缀迁移；`--steps N` 仅对 `down` 有效。无效或冲突的参数会在打开数据库之前直接失败。

当出现定义变更、文件缺失**或未知校验和**时，`verify` 会以退出码 2 退出。操作成功则以 0 退出；其他失败情况使用非零退出码，并包含原因与恢复指引。JSON 输出遵循常规的 Omnitron `{ ok, data }` / `{ ok: false, error, diagnostic }` 契约。

直接通过 CLI 写入迁移需要独立生命周期权限。在已纳管的控制器上，请使用[后端 Schema 计划](./cli.md#backend-replacement)来执行守护进程 Schema 变更。对于提供包级迁移脚本的独立生态，`omnitron infra migrate --dry-run` 会按依赖顺序列出已解析的包。

## 保证与限制 {#guarantees-and-limits}

| 机制 | 行为 |
| --- | --- |
| 执行引擎 | Kysera 持有单一执行引擎，涵盖 CLI 与 Titan 兼容 API |
| PostgreSQL 锁机制 | 由单个固定连接持有咨询锁并执行迁移；单连接池即可工作 |
| 默认原子性 | 每个迁移主体、历史记录行与校验和会一并提交 |
| 批处理原子性 | `transactionMode: 'batch'` 会将整个操作一并提交；要求支持事务且遇错即停 |
| 检查模式 | `status`、`inspect` 与演练（dry run）不会创建表或采纳历史记录 |
| 完整性 | SQL 定义拥有内容摘要；任意回调函数必须提供稳定的 `checksum` |
| 回滚 | 若缺少定义或缺少 `down` 处理程序，会在执行任何回滚前拒绝整个计划 |
| 重试 | 发生不明确的链路故障后不会盲目重试；应先检查持久化历史记录 |
| 清理 | 命令会关闭自身持有的连接，并保留操作失败与清理失败两者的信息 |

新的守护进程 PostgreSQL 迁移与本地 SQLite 迁移执行都会通过同一引擎记录校验和。较早的过程式守护进程定义携带已声明的 SHA-256 源码摘要，并在 CI 中与其不可变源文件核对；转译与安装路径不会改变这些摘要。新的 SQL 定义使用 `defineSqlMigration` 直接从 SQL 推导出摘要。

全新的数据库必须依次通过 `omnitron --json migrate up --daemon` 和 `omnitron --json migrate verify --daemon`。不含校验和的旧日志（journal）行仍保持 `unverified` 状态：无论是检查操作还是再次执行 `up`，都不会凭空伪造历史完整性或替换已记录的执行时间。添加校验和声明不会重写现有的迁移主体与历史记录。使用这些声明更新守护进程时，需要支持[经核验的元数据过渡](./backend-handoff.md#checksum-metadata-on-existing-migrations)的守护监护程序（guardian）。候选 CLI 会在更改生命周期状态前报告较旧的 guardian；这与应用 Schema 迁移或采纳历史哈希是相互独立的。

PostgreSQL 和 SQLite 支持事务性 Schema 变更。MySQL 的 DDL 可能会隐式提交，因此批处理模式拒绝 MySQL。SQLite 没有跨进程咨询锁：并发写入可能会因忙碌错误而失败。请串行化部署并显式处理此类失败。持有驱动连接池的进程必须监听其异步错误事件以及被拒绝的查询 Promise。

批处理模式接收根数据库句柄，而非调用方持有的事务。插件完成钩子会在批次提交后运行。`MigrationHookError.applied` 表示尽管其观察者失败，但数据库变更已经提交：切勿为了修复观察者而重新运行迁移主体。

## 接入现有应用 {#adopt-an-existing-application}

请保留已部署的日志、版本名称、校验和编码与锁标识。不要创建第二个日志，也不要根据表是否存在来推断迁移是否已执行。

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

文本锁标识使用 PostgreSQL `hashtext`，与先前使用 `pg_advisory_xact_lock(hashtext(...))` 的应用兼容。在滚动部署期间请保持锁标识不变。新应用使用内联校验和与单调递增的 `execution_order`；现有日志必须显式选择其实际使用的布局。如果请求的排序列不存在，适配器将予以拒绝。PostgreSQL 历史记录查找遵循连接的 `search_path`；显式指定 `schema` 可将日志固定到该 Schema。配置的校验和附属表仅在写入时创建；检查操作绝不会创建它。自定义 `MigrationHistory` 方法可在不重新实现执行、事务或锁机制的情况下适配现有的存储约束。

缺乏校验和的历史行属于**未验证**（unverified），不能证明源码未曾改动。在审查已应用的产物后，请使用运行器显式提供的 `adoptChecksums()` 或 `baseline(names)` API。两者都会获取迁移锁，且都不会覆盖已有的摘要。基线操作会在不运行迁移主体的情况下记录执行状态，因此需要确凿证据表明当前 Schema 已经匹配。

`createHardenedRunner` 和 `runMigrationCli` 为现有部署保留了此前的 Titan 日志、锁以及函数源码校验和格式。其首次使用即信任和回滚漂移行为仍作为兼容性策略保留；新应用应使用 `createMigrationRunner`。旧版错误构造函数以 `LegacyMigrationLockError` 和 `LegacyMigrationChecksumError` 的形式导出。

## 技术栈归属的迁移 {#stack-owned-migrations}

数据库依赖关系并不代表拥有变更 Schema 的权限。请通过应用别名声明唯一的迁移归属方；数据库名称和包目录可以不同：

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

单个绑定既可以是数组，也可以是对象。`MigrationBinding` 类型由 `@omnitron-dev/omnitron` 导出。每个模块导出上文所示的现有 `defineMigrationConfig`。其历史适配器、校验和编码与锁均保持独立；数组仅指定执行顺序，而非合并为同一份日志。

`config` 路径相对于应用所声明的 `cwd`。常规包构建必须在其编译产物负载中输出 `releaseConfig`。选定的本地发布版与远程部署均会精确使用已验证产物中的该成员。若成员缺失、发生变更或存在路径越界，将拒绝执行；导入的别名会保留其生产方所在的包。不存在回退到源码检出目录或其他迁移器的机制。

同一份规范化计划驱动本地启动、远程部署与诊断。在配置资源之前，本地技术栈会验证归属权、路径以及解析后的连接目标。在建立首个迁移连接之前，每个配置都会在隔离的子进程中被导入并解析其定义。定义工厂函数只能加载定义；连接创建归 `connect()` 负责。随后将使用应用自身 SDK 中的 `executeMigrationOperation` 执行迁移。SQL 和连接回调在运行时仍可能失败；预检通过并不保证迁移必然成功。

配置会收到解析后的完整 `DATABASE_URL`，包括 TLS 与会话选项。数据库路径必须与声明的数据库匹配。查询选项不能替换 URL 中的主机、端口、数据库或凭据。若同一解析目标存在多个冲突的归属方，计划将被拒绝。托管保管库解析仍属于技术栈现有环境契约的一部分；机密信息绝不会作为命令行参数传递。

迁移准备阶段会在选择迁移归属方之前，对照技术栈中的每个应用校验 `settings.appEnv`。非迁移应用可以拥有自己的环境覆盖配置；但出现未知的应用名称仍会导致计划被拒绝。每个选定的迁移器只会收到其自身解析后的应用环境（包括托管机密），而不会收到技术栈其他成员的环境。

所有请求的程序都会在执行任何迁移前完成准备。失败的迁移会阻止候选应用激活，且中断的迁移绝不会自动重试。先前已提交的注册表仍保持已提交状态：跨注册表或跨数据库不存在全局事务。请在决定如何恢复之前，配合使用兼容的 Schema 变更、备份以及 `status`/`verify`。

远程技术栈上的显式迁移归属方必须位于唯一确定的节点上，并在使用方之前处理。分布在不同节点上的多个归属方会在资源配置前被拒绝：当前的部署路径不具备全局迁移屏障。多副本应用不会被静默缩减为任意一个迁移归属方。

### 现有脚本 {#existing-scripts}

`migrate: true` 保留了传统的 `src/database/migrate.ts` → `dist/database/migrate.js` 程序约定，并以数据库名称作为其应用别名。对于这种兼容性写法，省略或设为根路径的 `cwd` 会保留 `apps/<database>`；若声明了其他 `cwd`，则以所声明的值为准。脚本会接收 `DATABASE_URL` 以及原生产方带应用前缀的连接字段。此旧版契约无法保留 URL 查询选项，因此会直接拒绝这些选项，而不是静默丢弃 TLS 或路由设置。从未控制过执行的 `migrationDir` 也会被拒绝，并提示改用显式绑定声明。

未声明启用或显式设为 `false` 表示不执行迁移。远程节点不再根据 `DATABASE_URL` 或常规脚本的存在与否推断权限。旧版布尔型绑定描述的是各节点的本地数据库；对于共享数据库，请使用显式归属方。非归属节点分配绝不会配置或迁移其控制器的服务。

### 预览与诊断 {#preview-and-diagnosis}

对于已注册的技术栈，迁移通过守护进程的 `OmnitronProject` 审查与执行契约（`reviewStackMigrations`、`migrateStack`、`getStackMigration`）运行：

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

添加 `--release <id> --ledger <file>`（每个迁移程序对应不超过 512 KiB 的有序 JSON 数组）后，流程会经由 `OmnitronProject.reviewReleaseMigrations` 和 `migrateRelease` 路由：对照保留的 PostgreSQL 绑定验证每个程序的账本，审查至多一处只读网关挂载变更（`gatewayTransition`、`activationAuthorized: false`），在关闭应用*之前*报告活动资源冲突（并在执行前立即复查），且仅在可证明已退役的 PostgreSQL 容器（`retiredBackup`）上允许经过审查的未知转储绕过。

裸执行的 `omnitron infra migrate --stack <project>/<stack>` 若未携带 `--dry-run`、`--status`，或未同时携带 `--review <sha256>` 与 `--request-id <uuid>`，会在打开任何数据库连接前被拒绝。复用已有的 `--request-id` 绝不会重放迁移；请改用 `--status <uuid>` 检查其状态。可选参数 `[app]` 可将审查或执行范围缩小至单个应用别名。只要回执的 `state` 不是 `succeeded`，`--status` 就会以非零状态码退出。

在没有已注册技术栈迁移策略的独立生态中，若不指定 `--stack`，`omnitron infra migrate [app] [--dry-run]` 会解析带有 `migrate` 脚本的工作区包，并按依赖顺序为每个包运行一次 `pnpm run migrate`。显式声明的 `migrate: false` 策略绝不会回退到工作区脚本。

Console 与 CLI 的技术栈诊断会展示归属方和程序可用性，而不会执行配置或打开数据库连接。数据库访问权限、Schema 兼容性与迁移完成情况仍然各自作为独立依据。运行时工作进程应通过只读运行器 API 检查所需的 Schema，而不是在启动时应用 DDL。

## 在首次写入前检查回退版本 {#post-write-recovery}

假设新版本添加了一个列并开始向其写入数据，先前运行的应用可能不再能理解已存储的行数据。在安排演练之前，请审查三个已发布的版本。

| 角色 | 问题 |
| --- | --- |
| `incumbent` | 当前正在服务流量的版本是哪一个？ |
| `candidate` | 拟议版本新增了哪些迁移文件？ |
| `recovery` | 在写入开始后，哪一个回退版本可以保留该迁移历史？ |

服务端入口 `@omnitron-dev/omnitron/recovery-review` 会读取本地 Git 源码、清单文件与归档包。该辅助入口返回需要在 QA 中检查的迁移路径。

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

请将 `registeredRoot` 指定为物理配置目录的绝对路径，并将 `apps` 指定为包含静态负载在内的完整构件别名列表。每个角色都需要各自的 `release`、`manifestSha256`、`storeRoot` 和 `sourceRoot`。请使用已发布的清单字节以及与已注册项目具有相同配置前缀的干净源码检出目录。

不匹配的情况可以识别出未记录的文件、缺失的源码或已变更的校验和。请保留原始清单并排查受影响的角色。`reviewHistoricalMigrationScope` 可以针对受支持的打包器说明历史生成边界，但它不授予部署权限。

同一个 `@omnitron-dev/omnitron/recovery-review` 入口还导出了离线认证期间使用的处理器恢复（handler-recovery）与记录验证辅助函数：

- `prepareHandlerRecovery(request)` 与 `stageHandlerRecoveryInputs(request, staging)`
  跨三个角色验证并暂存处理器变更输入。
- `reviewHandlerRecovery(request, proof)` 根据捕获的重放证据（`HandlerReplayEvidence`）检查已暂存的恢复计划。
- `reviewEsbuildInputs(request)` 跨发布构件验证固定的 esbuild 配置输入（`EsbuildProfile`、`EsbuildPins`）。
- `verifyRecoveryTranscript(input)` 根据预期的认证结果（`RecoveryQualificationExpected`）验证已记录的恢复执行记录。

源码审查通过后，仍然存在数据兼容性问题需要验证。请在隔离的 QA 环境中运行恢复认证 Pipeline，执行新的写入操作，并针对这些行数据验证回退版本。请保留成功的运行 ID 和探测提交（在 Console 和 `reviewedDeploymentRecovery` 中，`probeCommit` 均接受完整的小写 40 位 SHA-1 或 64 位 SHA-256 Git OID）。请参阅[发布证据要求](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/README.md#check-three-issued-releases-offline)。

## 经审查的增量式 PostgreSQL 迁移与数据所有者 {#reviewed-additive-postgres-migrations}

常规的 `preserve` 和 `seamless` 部署检查会拒绝向迁移历史中新增记录。若要在不可变的现役版本 **A**（incumbent）、已准备好的候选版本 **B** 以及另一个已准备好的回退版本 **C**（共享 B 的迁移历史与静态文件，同时能够服务由 B 写入的数据）之间应用经审查的增量式 PostgreSQL 迁移，请将 `pnpm exec xec migrate-release` 与接收端上独立安装的 PostgreSQL 数据所有者（data owner）配合使用。

### 前提条件 {#reviewed-additive-prerequisites}

- 分离的应用与迁移数据库登录凭据，且对所有写入方具备外部控制能力。
- 控制器上经过验证的恢复点与审计存储。
- 由经审查的 Pipeline 定义生成并在登记前完成检查的隔离完整及中断 QA 演练证据（包括重放）。
- 现有部署在显式登记前会保留其当前迁移策略；CLI 无法在主机上注册数据所有者。

### 运维人员工作流 {#reviewed-additive-workflow}

1. **暂存同 SDK 回退版本（如需要）：** 使用 `pnpm exec xec recovery-handlers --dry-run`（随后使用 `--review <digest>`），将针对提交 B 的经审查 TypeScript 处理器替换内容暂存到私有 Git 引用（`refs/omnitron/recovery/handlers-<review>`），通过 `xec recovery-export` 导出，并通过 `xec recovery-issue` 发布。使用来自 `@omnitron-dev/omnitron/recovery-review` 的 `reviewRegistryCliRelease` 独立验证现役版本的历史迁移程序。
2. **认证版本集合：** `pnpm exec xec migrate-release plan` 会为版本 A、B、C 以及 protocol-3 探测提交写入手动 Pipeline 定义（当使用处理器增量时，请在 `plan`、`enrollment`、`review` 和 `apply` 中一致地添加 `--approval` 与 `--approval-sha256`）。
3. **导出并比对登记输入：** 在 QA Pipeline 成功后，于绑定主机数据所有者之前，通过 `pnpm exec xec migrate-release enrollment` 导出认证摘要与所有者指纹（`deploymentAuthorized: false`）。
4. **审查并应用：** 运行 `pnpm exec xec migrate-release review`，检查返回的 `digest`，然后使用 `--review <digest>` 和一个全新的小写 `--operation-id <uuid>` 执行 `pnpm exec xec migrate-release apply`。

| 处理结果 | 含义 |
| --- | --- |
| `accepted` | 候选版本 B 通过了验证并达到稳定就绪状态（连续 `3` 个健康窗口）。 |
| `returned` | 现役版本 A 在原有已验证的 Schema 上恢复运行，或回退版本 C 在推进后的 Schema 上通过了验证。 |
| `cancelled` | 初始写入方栅栏（writer fence）被拒绝，并附带未发生变更的证明。 |
| `held` | 不存在经验证的下一步操作；请保留预留状态并通过 `xec migrate-release status --operation-id <uuid>` 进行检查。 |

### 数据所有者 API — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` 导出了由已登记接收端使用的主机侧 PostgreSQL 数据所有者原语（通过 `$OMNITRON_HOME/migration-owner/owner.sock` 下的私有 `0600` Unix 套接字提供的 `OmnitronPreservedDataOwner`）：

| 导出项 | 职责 |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | 将已批准的 `MigrationContext`（`qualification`、`layout`）、操作 UUID、`MigrationDataHost` 和 `PostgresMigrationStore` 绑定到本地经过身份认证的 Netron 所有者套接字 |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | 跨数据库隔离（fence）PostgreSQL 写入方角色并读取屏障（barrier）状态 |
| `PostgresMigrationStore` / `observePostgresMigration` | 持久化命令回执、验证按月分区并观测物理 Schema/迁移历史状态 |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | 执行经审查的保留式迁移转换并计算规范的 SHA-256 审查摘要 |
| `reviewRegistryCliRelease` | 根据源码、SDK 和锁文件固定版本验证历史注册表发布的迁移程序（`RegistryCliReleaseRequest`） |

有关故障模式、对账协调规则和恢复边界，请参阅[已安装的数据所有者契约](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/PRESERVED-MIGRATIONS.md)。

## 编程式调用与职责边界 {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` 是 CLI 的可复用操作层，负责连接清理并返回完整性信息。直接运行器（runner）暴露了 `up`、`upTo`、`down`、`reset`、`inspect`、`baseline` 和 `adoptChecksums`。`createMigrationRunnerWithPlugins` 在不改变执行引擎的前提下添加了生命周期钩子。在运行器当前连接上执行参数化 SQL 时，请使用 `migrationSqlClient(db)`。`loadMigrationFiles(directory)` 与兼容性 CLI 共享同一个 Node 文件加载器，并保留显式导出的校验和。`migrationLockKey(databaseName)` 为启动钩子复现了该 CLI 的历史锁标识；请在所有入口点之间保持同一标识。

Kysera 保持可独立安装并负责持久化机制。Titan 提供依赖注入（DI）、连接生命周期与环境事务上下文。Omnitron 提供运维默认配置、命令与诊断能力。应用自身负责 Schema 变更与特定于领域的数据转换。Console 仅消费 RPC 结果；它不包含迁移引擎，也绝不持有数据库凭据。

有关恢复与通知投递的内容，请参阅[运维诊断](diagnostics.md)。

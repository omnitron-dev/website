---
id: "zh/omnitron/migrations"
slug: "/zh/docs/omnitron/migrations"
title: "数据库迁移"
description: "通过共享的 Omnitron API 和 CLI 定义、检查并执行数据库迁移。"
locale: "zh"
canonicalId: "omnitron/migrations"
canonicalSha256: "41c9c274754ecbd0"
---

# 数据库迁移 {#database-migrations}

使用 `@omnitron-dev/omnitron/migration` 来定义、执行和检查迁移。`omnitron migrate` 使用的也是同一套 API。应用无需额外引入 Kysera 依赖或使用第二个迁移 CLI。

## 从单一配置开始 {#start-with-one-configuration}

安装 Omnitron 以及你的应用所使用的驱动。这个 PostgreSQL 示例通过一个精简适配器借用连接池；它不会初始化 Titan DI，也不会启动守护进程。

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

`--config path/to/config.ts` 用于选择其他配置。默认命令为 `status`；检查操作绝不会应用迁移。`--daemon` 会显式选择守护进程的注册表和数据库，不能与 `--config` 同时使用。`--to NAME` 会应用包含 `NAME` 在内的前缀范围；`--steps N` 仅适用于 `down`。无效或冲突的参数会在打开数据库之前直接失败。

当出现定义变更、文件缺失**或未知校验和**时，`verify` 会以退出码 2 退出。操作成功时以 0 退出；其他失败情况会返回非零退出码，并附带原因与恢复指引。JSON 输出遵循常规的 Omnitron `{ ok, data }` / `{ ok: false, error, diagnostic }` 契约。

直接使用 CLI 执行迁移写入需要独立的生命周期权限。在已纳管的控制器上，请使用[后端 Schema 计划](./cli.md#backend-replacement)来执行守护进程的 Schema 变更。对于提供包级迁移脚本的独立生态，`omnitron infra migrate --dry-run` 会按依赖顺序列出解析后的包。

## 保障与限制 {#guarantees-and-limits}

| 机制 | 行为 |
| --- | --- |
| 执行 | Kysera 持有唯一的执行引擎，涵盖 CLI 和 Titan 兼容 API |
| PostgreSQL 锁 | 由单个固定连接持有咨询锁（advisory lock）并执行迁移；单连接池即可正常工作 |
| 默认原子性 | 每次迁移的主体、历史记录行与校验和会一同提交 |
| 批量原子性 | `transactionMode: 'batch'` 会将整个操作一起提交；要求支持事务且在出错时中止 |
| 检查 | `status`、`inspect` 和试运行（dry run）不会创建表或接管历史记录 |
| 完整性 | SQL 定义自带内容摘要；任意回调必须提供稳定的 `checksum` |
| 回滚 | 在执行任何回滚前，若缺少定义或缺少 `down` 处理函数，整个计划都会被拒绝 |
| 重试 | 发生不明确的连接失败后不得盲目重试；应先检查持久化历史记录 |
| 清理 | 命令会关闭其拥有的连接，并同时保留操作失败和清理失败信息 |

新的守护进程 PostgreSQL 迁移和本地 SQLite 迁移执行都会通过同一套引擎记录校验和。较早的过程式守护进程定义带有声明的 SHA-256 源码摘要，并在 CI 中对照其不可变源文件进行校验；转译和安装路径不会改变这些摘要。新的 SQL 定义则使用 `defineSqlMigration` 直接从 SQL 推导出摘要。

全新数据库必须通过 `omnitron --json migrate up --daemon`，随后再通过 `omnitron --json migrate verify --daemon`。不带校验和的较早日志行会保持 `unverified` 状态：无论是检查还是再次执行 `up`，都不会凭空编造历史完整性记录或替换已记录的执行时间。添加校验和声明不会重写已有的迁移主体和历史记录。使用这些声明更新守护进程时，需要守护器（guardian）支持[受检元数据过渡](./backend-handoff.md#checksum-metadata-on-existing-migrations)。候选 CLI 会在更改生命周期状态之前报告旧版守护器；这与应用 Schema 迁移或接管历史哈希是分开的步骤。

PostgreSQL 和 SQLite 支持事务性的 Schema 变更。MySQL 的 DDL 可能会隐式提交，因此批量模式拒绝支持 MySQL。SQLite 没有跨进程咨询锁：并发写入可能会因数据库忙（busy）错误而失败。请串行化部署并显式处理此类失败。拥有驱动连接池的进程必须监听其异步错误事件以及被拒绝的查询 Promise。

批量模式接收的是根数据库句柄，而不是调用方持有的事务。插件完成钩子在批量提交之后运行。`MigrationHookError.applied` 表示尽管观察者失败了，数据库变更仍已提交：切勿为了修复观察者而重新运行迁移主体。

## 接管现有应用 {#adopt-an-existing-application}

请保留已部署的迁移日志（journal）、版本名称、校验和编码和锁标识。不要创建第二个迁移日志，也不要仅根据表是否存在来推断迁移是否已执行。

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

文本锁标识使用 PostgreSQL 的 `hashtext`，与先前使用 `pg_advisory_xact_lock(hashtext(...))` 的应用兼容。滚动部署期间请保持该标识不变。新应用使用内联校验和与单调递增的 `execution_order`；现有迁移日志必须显式配置其实际表结构布局。如果请求的排序列不存在，适配器会直接拒绝。PostgreSQL 历史记录查询遵循连接的 `search_path`；显式指定 `schema` 可将迁移日志固定到该 Schema。配置的校验和边车表（sidecar）仅在写入时创建；检查操作绝不会创建它。自定义的 `MigrationHistory` 方法可在不重新实现执行、事务或加锁逻辑的情况下适配现有的存储约束。

没有校验和的历史记录行处于**未验证（unverified）**状态，不能作为源码未变更的证明。在核查已应用的构建产物后，请使用运行器提供的显式 `adoptChecksums()` 或 `baseline(names)` API。两者都会获取迁移锁，且都不会覆盖已有的摘要。`baseline` 会在不运行迁移主体的情况下记录执行状态，因此需要确保已有充分证据表明 Schema 已经匹配。

`createHardenedRunner` 和 `runMigrationCli` 为现有部署保留了此前的 Titan 迁移日志、锁以及函数源码校验和格式。其“首次使用即信任”和“回滚漂移”行为仍作为兼容策略保留；新应用应当使用 `createMigrationRunner`。旧版错误构造函数以 `LegacyMigrationLockError` 和 `LegacyMigrationChecksumError` 导出。

## 由栈管理的迁移 {#stack-owned-migrations}

数据库依赖关系并不授予修改 Schema 的权限。请通过应用别名声明唯一的迁移所有者；数据库名称和包目录可以不同：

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

单个绑定可以是一个对象而不是数组。`MigrationBinding` 类型从 `@omnitron-dev/omnitron` 导出。每个模块都会导出前文所示的现有 `defineMigrationConfig`。其历史适配器、校验和编码和锁均保持独立；数组指定的是执行顺序，而非合并为同一个迁移日志。

`config` 相对于应用声明的 `cwd`。常规的包构建必须在其编译产物中输出 `releaseConfig`。选定的本地发布版和远程部署都会精确使用已验证产物中的该成员。如果成员缺失、被修改或越界，将会拒绝执行；导入的别名仍保留其生产方所在的包。不会回退到源码检出目录或其他迁移器。

同一份规范化计划驱动着本地启动、远程部署和诊断。在资源置备（provisioning）之前，本地栈会校验所有权、路径以及解析后的连接目标。在建立首个迁移连接之前，每个配置都会在一个隔离的子进程中被导入并解析其定义。定义工厂只能加载定义；连接创建由 `connect()` 负责。随后，执行阶段会使用应用自身 SDK 中的 `executeMigrationOperation`。SQL 和连接回调在运行时仍可能失败；预检通过并不保证迁移一定会成功。

配置会接收到完整的已解析 `DATABASE_URL`，其中包括 TLS 和会话选项。数据库路径必须与声明的数据库一致。查询选项不能替换 URL 中的主机、端口、数据库或凭据。若同一已解析目标存在冲突的所有者，计划将被拒绝。托管保险库（vault）的密钥解析仍是栈现有环境契约的一部分；机密信息绝不会作为命令参数传递。

迁移准备阶段会在选择迁移所有者之前，对照栈中的每个应用校验 `settings.appEnv`。不执行迁移的应用可以拥有各自的环境覆盖配置；但如果出现未知的应用名称，整个计划仍会被拒绝。每个选定的迁移器只会接收到其自身解析后的应用环境（包括托管机密），而不会收到栈中其他成员的环境。

在执行任何程序之前，所有请求的程序都会先完成准备。迁移失败会阻止候选应用的激活，且被中断的迁移绝不会自动重试。此前已提交的注册表仍保持已提交状态：跨注册表或跨数据库不存在全局事务。在决定如何恢复之前，请结合向后兼容的 Schema 变更、备份以及 `status`/`verify` 进行确认。

远程栈上的显式迁移所有者必须位于唯一且明确的节点上，并在使用方之前处理。分布在不同节点上的多个所有者会在置备前被拒绝：当前的部署路径没有全局迁移屏障。多副本应用不会被静默缩减为任一随意的迁移所有者。

### 现有脚本 {#existing-scripts}

`migrate: true` 保留了传统的 `src/database/migrate.ts` → `dist/database/migrate.js` 程序约定，并以数据库名称作为其应用别名。对于这种兼容性写法，如果省略 `cwd` 或将其设为根目录，则会保留 `apps/<database>`；若声明了其他 `cwd`，则以声明的为准。该脚本会接收 `DATABASE_URL` 以及原生产方带应用前缀的连接字段。这种旧版契约无法保留 URL 查询选项，因此会直接拒绝这些选项，而不是静默丢弃 TLS 或路由设置。`migrationDir` 从未实际控制过执行行为，因此会被拒绝，并提示改用显式绑定来解决。

未启用或设为 `false` 表示不执行迁移。远程节点不再根据 `DATABASE_URL` 或传统脚本的存在与否来推断迁移权限。旧版布尔型绑定描述的是每个节点的本地数据库；对于共享数据库，请使用显式所有者。非所有者的节点分配绝不会置备或迁移其所在控制器的服务。

### 预览与诊断 {#preview-and-diagnosis}

对于已注册的栈，迁移通过守护进程的 `OmnitronProject` 审查与执行契约（`reviewStackMigrations`、`migrateStack`、`getStackMigration`）运行：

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

不带 `--dry-run`、`--status`，或未同时提供 `--review <sha256>` 与 `--request-id <uuid>` 的裸命令 `omnitron infra migrate --stack <project>/<stack>` 会在打开任何数据库连接之前被拒绝。复用已有的 `--request-id` 绝不会重放迁移；请改用 `--status <uuid>` 检查其状态。可选参数 `[app]` 可将审查或执行范围缩小到单个应用别名。只要回执的 `state` 不是 `succeeded`，`--status` 就会以非零退出码退出。

在没有已注册栈迁移策略的独立生态中，不带 `--stack` 运行 `omnitron infra migrate [app] [--dry-run]` 时，会解析包含 `migrate` 脚本的工作区包，并按依赖顺序为每个包运行一次 `pnpm run migrate`。显式配置的 `migrate: false` 策略绝不会回退到工作区脚本。

控制台（Console）和 CLI 栈诊断无需执行配置或打开数据库连接即可显示所有者和程序可用性。数据库访问权限、Schema 兼容性与迁移完成状态各自作为独立证据保留。运行时工作进程应当通过只读运行器 API 检查其所需的 Schema，而不是在启动时直接应用 DDL。

## 在首次写入前检查回退版本 {#post-write-recovery}

假设新版本添加了一个列并开始向其中写入数据，此前运行的应用程序可能无法再识别已存储的行数据。请在安排演练之前审查三个已发布版本。

| 角色 | 问题 |
| --- | --- |
| `incumbent` | 当前是哪个版本在承载流量？ |
| `candidate` | 拟议版本新增了哪些迁移文件？ |
| `recovery` | 在写入开始后，哪个回退版本能够保留该迁移历史？ |

服务端入口 `@omnitron-dev/omnitron/recovery-review` 会读取本地 Git 源码、清单文件与归档包。该辅助入口会返回需要在 QA 中检查的迁移路径。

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

请将 `registeredRoot` 指定为物理配置目录的绝对路径，并将 `apps` 指定为包含静态载荷在内的完整产物别名列表。每个角色都需要各自的 `release`、`manifestSha256`、`storeRoot` 和 `sourceRoot`。请使用已发布的清单字节数据，以及与已注册项目具有相同配置前缀的干净源码检出。

如果出现不匹配，可能意味着存在未记录的文件、缺失的源码或已变更的校验和。请保留原始清单并排查受影响的角色。`reviewHistoricalMigrationScope` 可以为受支持的打包器说明历史生成边界，但它本身不授予任何部署权限。

同一个 `@omnitron-dev/omnitron/recovery-review` 入口还导出了在离线资格验证期间使用的处理器恢复与记录验证辅助函数：

- `prepareHandlerRecovery(request)` 与 `stageHandlerRecoveryInputs(request, staging)` 用于跨三个角色校验并暂存处理器变更输入。
- `reviewHandlerRecovery(request, proof)` 根据采集到的回放证据（`HandlerReplayEvidence`）检查已暂存的恢复计划。
- `reviewEsbuildInputs(request)` 跨发布产物校验已固定的 esbuild 配置输入（`EsbuildProfile`、`EsbuildPins`）。
- `verifyRecoveryTranscript(input)` 根据预期的资格验证结果（`RecoveryQualificationExpected`）验证已记录的恢复记录。

即使源码审查通过，数据兼容性问题依然存在。请在隔离的 QA 环境中运行恢复资格验证流水线（Pipeline），执行新的写入操作，并使用回退版本检查这些写入行。请保留成功的运行 ID 与探测提交（probe commit）。请参阅[发布证据要求](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/README.md#check-three-issued-releases-offline)。

## 经审查的增量 PostgreSQL 迁移与数据所有者 {#reviewed-additive-postgres-migrations}

常规的 `preserve` 和 `seamless` 部署检查会拒绝向迁移历史中追加内容。若要在不可变的当前活跃版本 **A**（在位版本）、已准备的候选版本 **B** 以及独立准备的回退版本 **C**（与 B 共享迁移历史和静态文件，同时能够处理 B 写入的数据）之间应用经审查的增量 PostgreSQL 迁移，请将 `pnpm exec xec migrate-release` 与接收端上独立安装的 PostgreSQL 数据所有者配合使用。

### 前置条件 {#reviewed-additive-prerequisites}

- 分离的应用程序数据库登录账号与迁移数据库登录账号，且对所有写入方具备外部控制能力。
- 控制器上具备经过验证的恢复点与审计存储。
- 由经审查的 Pipeline 定义生成并在注册前完成检查的隔离完整及中断 QA 演练证据（包含回放）。
- 现有部署在显式注册之前会保留其当前的迁移策略；CLI 无法在主机上注册数据所有者。

### 运维操作流程 {#reviewed-additive-workflow}

1. **暂存同 SDK 回退版本（如需要）：** 使用 `pnpm exec xec recovery-handlers --dry-run`（随后使用 `--review <digest>`）将针对提交 B 的经审查 TypeScript 处理器替换内容暂存到私有 Git 引用（`refs/omnitron/recovery/handlers-<review>`）中，使用 `xec recovery-export` 导出，并使用 `xec recovery-issue` 签发。使用来自 `@omnitron-dev/omnitron/recovery-review` 的 `reviewRegistryCliRelease` 独立验证在位版本的历史迁移程序。
2. **验证版本集合资格：** `pnpm exec xec migrate-release plan` 会为版本 A、B 和 C 以及 protocol-3 探测提交生成手动 Pipeline 定义（当使用处理器增量变更时，请在 `plan`、`enrollment`、`review` 和 `apply` 中一致添加 `--approval` 和 `--approval-sha256`）。
3. **导出并比对注册输入：** QA Pipeline 成功后，在绑定主机的数据所有者之前，使用 `pnpm exec xec migrate-release enrollment` 导出资格验证摘要与所有者指纹（`deploymentAuthorized: false`）。
4. **审查并应用：** 运行 `pnpm exec xec migrate-release review`，检查返回的 `digest`，然后使用 `--review <digest>` 与一个新的小写 `--operation-id <uuid>` 执行 `pnpm exec xec migrate-release apply`。

| 处理结果 | 含义 |
| --- | --- |
| `accepted` | 候选版本 B 通过了验证及稳定就绪检查（连续 `3` 个健康窗口）。 |
| `returned` | 在位版本 A 在原始已验证模式（schema）上恢复运行，或回退版本 C 在升级后的模式上通过了验证。 |
| `cancelled` | 初始写入方隔离（writer fence）被拒绝，并附有未发生任何变更的证明。 |
| `held` | 不存在已证实的下一步操作；保留预留状态，并通过 `xec migrate-release status --operation-id <uuid>` 进行检查。 |

### 数据所有者 API — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` 导出了供已注册接收端使用的主机侧 PostgreSQL 数据所有者原语（通过 `$OMNITRON_HOME/migration-owner/owner.sock` 下权限为 `0600` 的私有 Unix 套接字提供的 `OmnitronPreservedDataOwner`）：

| 导出项 | 职责 |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | 将已批准的 `MigrationContext`（`qualification`、`layout`）、操作 UUID、`MigrationDataHost` 与 `PostgresMigrationStore` 绑定到本地经身份验证的 Netron 所有者套接字 |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | 跨数据库对 PostgreSQL 写入角色执行隔离（fence）并读取屏障（barrier）状态 |
| `PostgresMigrationStore` / `observePostgresMigration` | 持久化持久性命令回执、校验按月分区并观测物理模式与历史状态 |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | 执行经审查的保留式迁移转换并计算规范的 SHA-256 审查摘要 |
| `reviewRegistryCliRelease` | 根据源码、SDK 与锁文件固定信息（`RegistryCliReleaseRequest`）验证由注册表签发的历史迁移程序 |

有关故障模式、协调规则和恢复边界，请参阅[已安装的数据所有者契约](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/PRESERVED-MIGRATIONS.md)。

## 编程式使用与职责边界 {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` 是 CLI 的可复用操作层，负责连接清理并返回完整性信息。直接执行器暴露了 `up`、`upTo`、`down`、`reset`、`inspect`、`baseline` 和 `adoptChecksums` 方法。`createMigrationRunnerWithPlugins` 可在不改变执行引擎的前提下添加生命周期钩子。在执行器的当前连接上执行参数化 SQL 时请使用 `migrationSqlClient(db)`。`loadMigrationFiles(directory)` 与兼容性 CLI 共用同一个 Node 文件加载器，并保留显式导出的校验和。`migrationLockKey(databaseName)` 为启动钩子复现该 CLI 的历史锁标识；请在所有入口点之间保持相同的标识。

Kysera 仍保持可独立安装并负责持久化机制。Titan 提供依赖注入（DI）、连接生命周期以及环境事务上下文。Omnitron 提供运维默认配置、命令与诊断能力。应用程序负责模式变更与特定领域的数据转换。控制台（Console）仅消费 RPC 结果；它不包含迁移引擎，也从不持有数据库凭据。

有关恢复与通知投递的信息，请参阅[运维诊断](diagnostics.md)。

---
id: "zh/omnitron/migrations"
slug: "/zh/docs/omnitron/migrations"
title: "数据库迁移"
description: "通过共享的 Omnitron API 和 CLI 定义、检查并执行数据库迁移。"
locale: "zh"
canonicalId: "omnitron/migrations"
canonicalSha256: "762a339a356e5260"
---

# 数据库迁移 {#database-migrations}

使用 `@omnitron-dev/omnitron/migration` 进行迁移定义、执行与检查。`omnitron migrate` 使用的是同一个 API，应用程序无需额外引入 Kysera 依赖或另一套迁移 CLI。

## 从单一配置开始 {#start-with-one-configuration}

安装 Omnitron 以及应用所使用的数据库驱动。以下 PostgreSQL 示例通过轻量适配器借用连接池，不会初始化 Titan DI 或启动守护进程。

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

`--config path/to/config.ts` 用于指定其他配置文件。默认命令为 `status`；检查操作绝不会应用迁移。`--daemon` 会显式选择守护进程的注册表和数据库，且不能与 `--config` 同时使用。`--to NAME` 应用包含目标名称在内的前缀迁移；`--steps N` 仅对 `down` 有效。无效或冲突的参数会在打开数据库前直接失败。

当检测到定义已更改、文件缺失**或存在未知校验和**时，`verify` 会以退出码 2 退出。操作成功时退出码为 0；其他失败情况均返回非零退出码，并附带原因与恢复指引。JSON 输出遵循 Omnitron 标准的 `{ ok, data }` / `{ ok: false, error, diagnostic }` 契约。

直接通过 CLI 执行迁移写入需要具备独立生命周期权限。在已纳管的控制器上，请使用[后端模式变更计划](./cli.md#backend-replacement)执行守护进程的模式变更。对于提供包级迁移脚本的独立生态，运行 `omnitron infra migrate --dry-run` 可按依赖顺序列出已解析的包。

## 保障与限制 {#guarantees-and-limits}

| 机制 | 行为 |
| --- | --- |
| 执行 | 由 Kysera 提供单一执行引擎，包括 CLI 与 Titan 兼容 API |
| PostgreSQL 锁定 | 由单个固定连接持有咨询锁并执行迁移；单连接池即可正常工作 |
| 默认原子性 | 每个迁移主体、历史记录行与校验和一同提交 |
| 批量原子性 | `transactionMode: 'batch'` 将整批操作一同提交；要求支持事务并在出错时中止 |
| 检查 | `status`、`inspect` 与空运行（dry run）不会创建表或纳管历史记录 |
| 完整性 | SQL 定义自带内容摘要；任意回调必须提供稳定的 `checksum` |
| 回滚 | 若存在缺失的定义或缺失的 `down` 处理程序，会在任何回滚前拒绝整个计划 |
| 重试 | 连接发生不明确失败后不会盲目重试；需先检查持久化历史记录 |
| 清理 | 命令会关闭自身持有的连接，并同时保留操作失败与清理失败的信息 |

新的守护进程 PostgreSQL 和本地 SQLite 迁移执行都会通过同一个引擎记录校验和。较早的过程式守护进程定义带有声明的 SHA-256 源码摘要，并在 CI 中与不可变源文件核验；转译和安装路径不会改变这些摘要。新的 SQL 定义使用 `defineSqlMigration` 直接从 SQL 派生其摘要。

全新数据库必须依次通过 `omnitron --json migrate up --daemon` 和 `omnitron --json migrate verify --daemon`。不包含校验和的早期日志行保持为 `unverified`：无论是检查还是再次执行 `up`，都不会凭空伪造历史完整性或替换已记录的执行时间。添加校验和声明不会重写现有的迁移主体与历史记录。使用这些声明更新守护进程需要支持[带校验的元数据过渡](./backend-handoff.md#checksum-metadata-on-existing-migrations)的 Guardian。候选 CLI 会在更改生命周期状态前报告较旧的 Guardian；这与应用模式迁移或纳管历史哈希是相互独立的。

PostgreSQL 和 SQLite 支持事务性模式变更。MySQL DDL 可能会隐式提交，因此批量模式不支持 MySQL。SQLite 没有跨进程咨询锁：并发写入者可能会因数据库忙碌错误而失败。请串行化部署并显式处理该失败情况。持有驱动连接池的进程必须监听其异步错误事件以及被拒绝的查询 Promise。

批量模式接收根数据库句柄，而不是调用方持有的事务。插件完成钩子在整批提交之后运行。`MigrationHookError.applied` 表示尽管观察器失败，但数据库变更已经提交：切勿为了修复观察器而重新运行迁移主体。

## 纳管现有应用 {#adopt-an-existing-application}

保留已部署的日志表、版本名称、校验和编码及锁标识。不要创建第二个日志表，也不要根据表是否存在来推断迁移是否已执行。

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

文本锁标识使用 PostgreSQL 的 `hashtext`，与先前使用 `pg_advisory_xact_lock(hashtext(...))` 的应用兼容。在滚动部署期间请保持该标识不变。新应用使用内联校验和与单调递增的 `execution_order`；现有日志表必须显式指定其实际表结构布局。若请求的排序列不存在，适配器将拒绝执行。PostgreSQL 的历史记录查询遵循连接的 `search_path`；显式指定 `schema` 可将日志表固定到该模式。配置的校验和附属表（sidecar）仅在写入时创建；检查操作绝不会创建它。自定义 `MigrationHistory` 方法可在无需重新实现执行、事务或锁机制的前提下适配现有存储约束。

缺少校验和的历史记录行属于**未验证（unverified）**状态，不能证明源码未发生变更。在审查已应用的产物后，请使用运行器显式的 `adoptChecksums()` 或 `baseline(names)` API。两者都会获取迁移锁，且都不会覆盖已有的摘要。基线（baseline）在不运行迁移主体的情况下记录执行状态，因此需要确保已有证据表明数据库模式已经匹配。

`createHardenedRunner` 和 `runMigrationCli` 为现有部署保留了此前的 Titan 日志表、锁和函数源码校验和格式。其首次使用即信任（trust-on-first-use）与回滚漂移行为仍作为兼容性策略保留；新应用应使用 `createMigrationRunner`。旧版错误构造函数以 `LegacyMigrationLockError` 和 `LegacyMigrationChecksumError` 导出。

## 栈归属的迁移 {#stack-owned-migrations}

数据库依赖关系本身并不授予模式变更权限。请按应用别名声明一个迁移归属方；数据库名称与包目录可以不同：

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

单个绑定可以是对象而非数组。`MigrationBinding` 类型从 `@omnitron-dev/omnitron` 导出。每个模块导出上文所示的 `defineMigrationConfig`。各自的历史适配器、校验和编码和锁保持独立；数组仅指定执行顺序，而非合并日志表。

`config` 相对于应用声明的 `cwd`。常规包构建必须在其编译产物中输出 `releaseConfig`。选定的本地发布版与远程部署均使用经过验证的产物中的这一确切成员。缺失、已变更或越界的成员将被拒绝执行；导入的别名会保留其生产方包。不会回退到源码检出目录或其他迁移器。

同一份规范化计划驱动本地启动、远程部署与诊断。在供应资源之前，本地栈会校验归属权、路径以及解析后的连接目标。在建立首个迁移连接之前，会在隔离的子进程中导入每个配置并解析其定义。定义工厂函数只能加载定义；连接创建由 `connect()` 负责。随后通过应用自身 SDK 中的 `executeMigrationOperation` 执行迁移。SQL 与连接回调在运行时仍可能失败；预检通过并不代表迁移必然成功。

配置会接收解析后的完整 `DATABASE_URL`，包括 TLS 与会话选项。数据库路径必须与声明的数据库一致。查询参数不能替换 URL 的主机、端口、数据库或凭据。若同一解析目标存在冲突的归属方，计划将被拒绝。托管保管库（vault）解析仍属于栈现有环境契约的一部分；密钥绝不会作为命令行参数传递。

迁移准备阶段会在选择迁移归属方之前，针对栈中的每个应用校验 `settings.appEnv`。不执行迁移的应用可以有自己的环境覆盖配置；但未知的应用名称仍会导致计划被拒绝。每个选定的迁移器仅接收其自身解析后的应用环境（包括托管密钥），而不会接收栈中其他成员的环境。

在执行任何迁移之前，会先准备好所有请求的程序。迁移失败会阻止候选应用的激活，且中断的迁移绝不会自动重试。先前已提交的注册表仍保持已提交状态：跨注册表或跨数据库不存在全局事务。在决定如何恢复之前，请结合向后兼容的模式变更、备份以及 `status`/`verify` 进行排查。

远程栈上的显式迁移归属方必须位于唯一明确的节点上，并在消费方之前处理。分布在多个不同节点上的多个归属方会在供应资源前被拒绝：当前部署路径不具备全局迁移屏障（barrier）。多副本应用不会被静默缩减为任意一个迁移归属方。

### 现有脚本 {#existing-scripts}

`migrate: true` 保留传统的 `src/database/migrate.ts` → `dist/database/migrate.js` 程序，并以数据库名称作为其应用别名。对于这种兼容写法，若省略 `cwd` 或将其设为根目录，则保留 `apps/<database>`；若声明了其他 `cwd`，则以声明的为准。该脚本接收 `DATABASE_URL` 以及原生产方带应用前缀的连接字段。此旧版契约无法保留 URL 查询选项，因此会直接拒绝这些选项，而不会丢弃 TLS 或路由设置。从未实际控制过执行的 `migrationDir` 也会被拒绝，并提示改用显式绑定。

未启用或设为 false 表示不执行迁移。远程节点不再根据 `DATABASE_URL` 或传统脚本的存在来推断迁移权限。旧版布尔绑定仅描述各节点的本地数据库；对于共享数据库，请使用显式归属方。非归属方的节点分配绝不会供应或迁移其控制器的服务。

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

若仅运行 `omnitron infra migrate --stack <project>/<stack>`，而未提供 `--dry-run`、`--status`，或同时提供 `--review <sha256>` 与 `--request-id <uuid>`，则会在打开任何数据库连接前被拒绝。复用已有的 `--request-id` 绝不会重放迁移；请改用 `--status <uuid>` 检查其状态。可选参数 `[app]` 可将审查或执行范围缩小至单个应用别名。只要回执的 `state` 不是 `succeeded`，`--status` 就会以非零退出码退出。

在没有已注册栈迁移策略的独立生态中，不带 `--stack` 运行 `omnitron infra migrate [app] [--dry-run]` 会解析包含 `migrate` 脚本的工作区包，并按依赖顺序为每个包运行一次 `pnpm run migrate`。显式配置的 `migrate: false` 策略绝不会回退执行工作区脚本。

Console 和 CLI 的栈诊断在不执行配置或打开数据库连接的情况下，即可显示归属方与程序可用性。数据库访问、模式兼容性与迁移完成状态仍是各自独立的证据。运行时工作进程应通过只读的运行器 API 检查所需模式，而不是在启动时应用 DDL。

## 在首次写入前检查回退版本 {#post-write-recovery}

假设新版本新增了一个列并开始向其中写入数据。此前正在运行的应用可能无法再理解已存储的行数据。在安排演练之前，请先审查三个已发布的版本。

| 角色 | 问题 |
| --- | --- |
| `incumbent` | 当前提供流量服务的版本是哪一个？ |
| `candidate` | 拟议版本新增了哪些迁移文件？ |
| `recovery` | 写入开始后，哪个回退版本能够保留该历史记录？ |

服务端入口 `@omnitron-dev/omnitron/recovery-review` 会读取本地 Git 源码、清单和归档文件。该辅助工具会返回需要在 QA 中检查的迁移路径。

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

将 `registeredRoot` 指定为物理配置目录的绝对路径，并将 `apps` 指定为产物别名的完整列表（包括静态负载）。每个角色都需要各自的 `release`、`manifestSha256`、`storeRoot` 和 `sourceRoot`。请使用已发布的清单字节以及与已注册项目具有相同配置前缀的干净源码检出目录。

不匹配项可以识别出未记录的文件、缺失的源码或发生变更的校验和。请保留原始清单并调查受影响的角色。`reviewHistoricalMigrationScope` 可以为受支持的打包器说明历史生成边界，但它不授予部署权限。

同一个 `@omnitron-dev/omnitron/recovery-review` 入口还导出了用于离线资质验证的处理器恢复和记录核验辅助函数：

- `prepareHandlerRecovery(request)` 和 `stageHandlerRecoveryInputs(request, staging)` 用于跨这三个角色校验并暂存处理器变更输入。
- `reviewHandlerRecovery(request, proof)` 根据捕获的重放证据（`HandlerReplayEvidence`）检查已暂存的恢复计划。
- `reviewEsbuildInputs(request)` 跨发布产物校验固定的 esbuild 配置文件输入（`EsbuildProfile`、`EsbuildPins`）。
- `verifyRecoveryTranscript(input)` 根据预期的资质验证结果（`RecoveryQualificationExpected`）核验已记录的恢复记录。

源码审查通过后，仍然存在数据兼容性问题。请在隔离的 QA 环境中运行恢复资质验证流水线（Pipeline），执行新的写入操作，并针对这些行数据检查回退版本。请保留成功的运行 ID 和探测提交。请参阅[发布证据要求](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/README.md#check-three-issued-releases-offline)。

## 编程式使用与职责边界 {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` 是 CLI 的可复用操作层。它负责连接清理并返回完整性信息。直接运行器暴露了 `up`、`upTo`、`down`、`reset`、`inspect`、`baseline` 和 `adoptChecksums`。`createMigrationRunnerWithPlugins` 在不改变执行引擎的前提下添加了生命周期钩子。在运行器的当前连接上，使用 `migrationSqlClient(db)` 执行参数化 SQL。`loadMigrationFiles(directory)` 与兼容 CLI 共享 Node 文件加载器，并保留显式导出的校验和。`migrationLockKey(databaseName)` 为启动钩子复现该 CLI 的历史锁标识；请在所有入口点之间保持相同的标识。

Kysera 仍可独立安装，负责持久化机制。Titan 添加了 DI（依赖注入）、连接生命周期和环境事务上下文。Omnitron 添加了运维默认值、命令和诊断能力。应用自身负责模式（schema）变更和特定于领域的数据转换。Console 消费 RPC 结果；它不包含迁移引擎，也绝不拥有数据库凭据。

有关恢复和通知投递的信息，请参阅[运维诊断](diagnostics.md)。

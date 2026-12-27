---
id: "zh/omnitron/migrations"
slug: "/zh/docs/omnitron/migrations"
title: "数据库迁移"
description: "通过共享的 Omnitron API 和 CLI 定义、检查并执行数据库迁移。"
locale: "zh"
canonicalId: "omnitron/migrations"
canonicalSha256: "79d565c4817b41f0"
---

# 数据库迁移 {#database-migrations}

使用 `@omnitron-dev/omnitron/migration` 进行迁移定义、执行与检查。`omnitron migrate` 使用相同的 API。应用程序无需单独引入 Kysera 依赖或使用第二个迁移 CLI。

## 从单一配置开始 {#start-with-one-configuration}

安装 Omnitron 以及应用程序使用的驱动程序。以下 PostgreSQL 示例通过精简适配器借用连接池；它不会初始化 Titan DI 或启动守护进程。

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

`--config path/to/config.ts` 用于选择其他配置。默认命令为 `status`；检查操作绝不会应用迁移。`--daemon` 显式选择守护进程的注册表和数据库，它不能与 `--config` 同时使用。`--to NAME` 应用包含目标在内的前缀；`--steps N` 仅对 `down` 有效。无效或冲突的参数会在打开数据库之前失败。

当定义发生变更、文件缺失**或校验和未知**时，`verify` 以退出码 2 退出。操作成功时以 0 退出；其他失败使用非零退出码，并包含原因和恢复指导。JSON 输出遵循标准的 Omnitron `{ ok, data }` / `{ ok: false, error, diagnostic }` 契约。

直接通过 CLI 执行迁移写入需要独立生命周期权限。在已注册的控制器上，请使用[后端 Schema 计划](./cli.md#backend-replacement)进行守护进程 Schema 变更。对于提供包级迁移脚本的独立生态，`omnitron infra migrate --dry-run` 会按依赖顺序列出已解析的包。

## 保证与限制 {#guarantees-and-limits}

| 机制 | 行为 |
| --- | --- |
| 执行 | Kysera 拥有单一执行引擎，包括 CLI 和 Titan 兼容 API |
| PostgreSQL 锁定 | 一个固定连接持有咨询锁（advisory lock）并执行迁移；单连接连接池即可工作 |
| 默认原子性 | 每个迁移主体、历史记录行和校验和一起提交 |
| 批量原子性 | `transactionMode: 'batch'` 将整个操作一起提交；要求支持事务并在出错时停止 |
| 检查 | `status`、`inspect` 和空运行（dry run）不会创建表或纳管历史记录 |
| 完整性 | SQL 定义具有内容摘要；任意回调必须提供稳定的 `checksum` |
| 回滚 | 缺失定义或缺失 `down` 处理程序会在任何回滚前拒绝整个计划 |
| 重试 | 出现不明确的连接失败后不会盲目重试；应先检查持久化历史记录 |
| 清理 | 命令会关闭其拥有的连接，并同时保留操作失败和清理失败信息 |

新的守护进程 PostgreSQL 和本地 SQLite 迁移执行会通过同一引擎记录校验和。较旧的过程式守护进程定义带有声明的 SHA-256 源码摘要，并在 CI 中与不可变源文件进行校验；转译和安装路径不会改变它们。新的 SQL 定义使用 `defineSqlMigration` 直接从 SQL 派生其摘要。

全新的数据库必须先通过 `omnitron --json migrate up --daemon`，随后通过 `omnitron --json migrate verify --daemon`。没有校验和的旧日志行仍保持 `unverified`：无论是检查还是再次执行 `up`，都不会凭空生成历史完整性或替换已记录的执行时间。添加校验和声明不会重写现有的迁移主体和历史记录。使用这些声明更新守护进程需要支持[已校验元数据过渡](./backend-handoff.md#checksum-metadata-on-existing-migrations)的守护者（guardian）。候选 CLI 会在更改生命周期状态前报告较旧的守护者；这与应用 Schema 迁移或纳管历史哈希是分开的。

PostgreSQL 和 SQLite 支持事务性 Schema 变更。MySQL DDL 可能会隐式提交，因此批量模式（batch mode）拒绝使用 MySQL。SQLite 没有跨进程咨询锁：并发写入可能会因繁忙错误而失败。请串行化部署并显式处理该失败。拥有驱动连接池的进程必须监听其异步错误事件以及被拒绝的查询 Promise。

批量模式接收根数据库句柄，而不是调用方拥有的事务。插件完成钩子在批次提交后运行。`MigrationHookError.applied` 表示即使其观察器失败，数据库变更也已提交：切勿为了修复观察器而重新运行迁移主体。

## 纳管现有应用程序 {#adopt-an-existing-application}

保留已部署的日志、版本名称、校验和编码和锁标识。切勿创建第二个日志或根据表的存在来推断执行状态。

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

文本锁标识使用 PostgreSQL `hashtext`，与先前使用 `pg_advisory_xact_lock(hashtext(...))` 的应用程序兼容。在滚动部署期间保持该标识不变。新应用程序使用内联校验和以及单调递增的 `execution_order`；现有日志必须显式选择其实际布局。如果请求的排序列不存在，适配器会拒绝执行。PostgreSQL 历史记录查找遵循连接的 `search_path`；显式指定 `schema` 可将日志固定到该 Schema。配置的校验和边车（sidecar）表仅在写入时创建；检查操作绝不会创建它。自定义 `MigrationHistory` 方法支持现有的存储约束，而无需重新实现执行、事务或锁定逻辑。

没有校验和的历史行属于**未验证（unverified）**状态，不能证明源码未更改。在审查已应用的产物后，请使用运行器的显式 `adoptChecksums()` 或 `baseline(names)` API。两者都会获取迁移锁；且都不会覆盖现有摘要。基线（baseline）操作在不运行迁移主体的情况下记录执行，因此需要有证据表明 Schema 已经匹配。

`createHardenedRunner` 和 `runMigrationCli` 为现有部署保留了先前的 Titan 日志、锁和函数源码校验和格式。其首次使用时信任（trust-on-first-use）和回滚漂移行为仍作为兼容策略保留；新应用程序应使用 `createMigrationRunner`。旧版错误构造函数导出为 `LegacyMigrationLockError` 和 `LegacyMigrationChecksumError`。

## 栈归属迁移 {#stack-owned-migrations}

数据库依赖关系并不代表拥有 Schema 变更权限。请通过应用程序别名声明一个迁移所有者；数据库名称与包目录可以不同：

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

单个绑定可以是对象而非数组。`MigrationBinding` 类型从 `@omnitron-dev/omnitron` 导出。每个模块导出上面展示的现有 `defineMigrationConfig`。其历史记录适配器、校验和编码和锁保持独立；该数组指定的是执行顺序，而非合并的日志。

`config` 相对于应用程序声明的 `cwd`。常规包构建必须在编译产物中发出 `releaseConfig`。选定的本地发布版本和远程部署都会使用已验证产物中的该确切成员。缺失、被修改或越界的成员会拒绝执行；导入的别名会保留其生产者的包。不存在回退到源码检出或其他迁移器的机制。

同一套规范化计划驱动本地启动、远程部署和诊断。在置备之前，本地栈会验证所有权、路径和已解析的连接目标。在首次建立迁移连接之前，每个配置都会在隔离的子进程中导入并解析其定义。定义工厂函数只能加载定义；`connect()` 负责创建连接。随后执行会使用应用程序自身 SDK 中的 `executeMigrationOperation`。SQL 和连接回调在运行时仍可能失败；预检并不能证明迁移一定会成功。

配置会接收完整解析后的 `DATABASE_URL`，包括 TLS 和会话选项。数据库路径必须与声明的数据库匹配。查询选项不能替换 URL 中的主机、端口、数据库或凭据。同一解析目标若存在冲突的所有者，计划将被拒绝。托管保险库（vault）解析仍属于栈现有环境契约的一部分；机密信息绝不会作为命令行参数传递。

迁移准备阶段会在选择迁移所有者之前，针对栈中的每个应用程序验证 `settings.appEnv`。非迁移应用程序可以拥有自己的环境覆盖配置；未知的应用程序名称仍会导致计划被拒绝。每个选定的迁移器仅接收其自身已解析的应用程序环境（包括托管机密），而不是其他栈成员的环境。

所有请求的程序都会在执行任何迁移之前完成准备。失败的迁移会阻止候选应用程序激活，且中断的迁移绝不会自动重试。先前已提交的注册表仍保持已提交状态：跨注册表或数据库不存在全局事务。在决定如何恢复之前，请使用兼容的 Schema 变更、备份以及 `status`/`verify`。

远程栈上的显式迁移所有者必须占据一个无歧义的节点，并在消费者之前处理。分散在不同节点上的多个所有者会在置备前被拒绝：当前的部署路径没有全局迁移屏障。不会将多副本应用程序静默缩减为任意某个迁移所有者。

### 现有脚本 {#existing-scripts}

`migrate: true` 保留了传统的 `src/database/migrate.ts` → `dist/database/migrate.js` 程序，并以数据库名称作为其应用程序别名。对于此兼容写法，省略或根路径的 `cwd` 会保留 `apps/<database>`；其他声明的 `cwd` 具有更高优先级。该脚本接收 `DATABASE_URL` 以及原始生产者的带应用前缀的连接字段。此旧版契约无法保留 URL 查询选项，并且会拒绝包含这些选项的配置，而不是丢弃 TLS 或路由设置。`migrationDir` 从未控制过执行，因此会被拒绝，并提示改用显式声明绑定的修复建议。

未启用或设为 false 表示不执行迁移。远程节点不再根据 `DATABASE_URL` 或传统脚本的存在来推断权限。旧版布尔绑定描述的是每个节点的本地数据库；对于共享数据库，请使用显式所有者。非所有者的节点分配绝不会置备或迁移其控制器的服务。

### 预览与诊断 {#preview-and-diagnosis}

```bash
omnitron infra migrate --stack dev --dry-run
omnitron infra migrate --stack dev
```

独立命令使用相同的声明目标和有序配置。它读取应用程序和栈的显式环境，或调用方的环境；它不会凭空生成连接默认值或获取托管保险库。已注册栈或远程栈需要已选定的控制器。如果不存在数据库迁移策略，先前显式调用的 `infra migrate` 路径仍会按依赖顺序运行工作区包的 `migrate` 脚本。显式设为 false 的策略绝不会回退到这些脚本。

在 Omnitron 0.4.12 和 0.4.13 中，选择已声明的栈并不会使所有者的已解析应用程序环境对该独立命令可用。如果数据库 URL 仅存在于该托管环境中，规划会在运行任何迁移 SQL 之前被拒绝。已声明的迁移所有者与 CLI 解析其连接的能力是两项独立的检查。

Console 和 CLI 栈诊断会显示所有者和程序可用性，而不会执行配置或打开数据库连接。数据库访问、Schema 兼容性和迁移完成情况仍是各自独立的证据。运行时工作进程应通过只读运行器 API 检查其所需的 Schema，而不是在启动时应用 DDL。

## 在首次写入前检查回退版本 {#post-write-recovery}

假设新版本添加了一个列并开始向其中写入数据。此前运行的应用程序可能无法再理解已存储的行。在安排演练之前，请先审查三个已发布的版本。

| 角色 | 问题 |
| --- | --- |
| `incumbent` | 当前是哪个版本在承载流量？ |
| `candidate` | 拟议版本新增了哪些迁移文件？ |
| `recovery` | 开始写入后，哪个回退版本能够保留该历史记录？ |

服务端入口点 `@omnitron-dev/omnitron/recovery-review` 会读取本地 Git 源码、清单（manifest）和归档文件。该辅助工具会返回需要在 QA 中检查的迁移路径。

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

请将 `registeredRoot` 指定为绝对物理配置目录，并将 `apps` 指定为包含静态载荷在内的完整制品别名列表。每个角色都需要各自的 `release`、`manifestSha256`、`storeRoot` 和 `sourceRoot`。请使用已发布的清单字节以及与已注册项目具有相同配置前缀的干净源码检出。

不匹配的情况可以识别出未记录的文件、缺失的源码或已更改的校验和。请保留原始清单并排查受影响的角色。`reviewHistoricalMigrationScope` 可以说明受支持打包器的历史生成边界，但它本身并不授予部署权限。

即使源码审查通过，仍存在数据兼容性问题需要验证。请在隔离的 QA 环境中运行恢复资格验证流水线（Pipeline），执行新的写入操作，并使用回退版本检查这些数据行。请保留成功的运行 ID 和探测提交（probe commit）。另请参阅[版本发布证据要求](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/README.md#check-three-issued-releases-offline)。

## 编程式使用与职责边界 {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` 是 CLI 的可复用操作层。它负责连接清理并返回完整性信息。直接运行器暴露了 `up`、`upTo`、`down`、`reset`、`inspect`、`baseline` 和 `adoptChecksums`。`createMigrationRunnerWithPlugins` 在不改变执行引擎的前提下添加了生命周期钩子。在运行器的当前连接上，请使用 `migrationSqlClient(db)` 执行参数化 SQL。`loadMigrationFiles(directory)` 与兼容 CLI 共享 Node 文件加载器，并保留显式导出的校验和。`migrationLockKey(databaseName)` 为启动钩子复现了该 CLI 的历史锁标识；请在所有入口点之间保持相同的锁标识。

Kysera 仍保持独立可安装，并负责持久化机制。Titan 添加了依赖注入（DI）、连接生命周期以及环境事务上下文。Omnitron 添加了运维默认值、命令和诊断能力。应用程序负责 Schema 变更和特定于业务域的数据转换。Console 消费 RPC 结果；它不包含迁移引擎，也从不持有数据库凭据。

有关恢复与通知投递的详细信息，请参阅[运维诊断](diagnostics.md)。

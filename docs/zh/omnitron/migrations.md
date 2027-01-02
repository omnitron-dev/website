---
id: "zh/omnitron/migrations"
slug: "/zh/docs/omnitron/migrations"
title: "数据库迁移"
description: "通过共享的 Omnitron API 与 CLI 定义、检查并执行数据库迁移。"
locale: "zh"
canonicalId: "omnitron/migrations"
canonicalSha256: "0ae64bf1e2ead1ff"
---

# 数据库迁移 {#database-migrations}

使用 `@omnitron-dev/omnitron/migration` 进行迁移定义、执行与检查。`omnitron migrate` 同样使用该 API。应用无需单独引入 Kysera 依赖，也无需第二个迁移 CLI。

## 从单一配置开始 {#start-with-one-configuration}

安装 Omnitron 以及应用所使用的数据库驱动。下面这个 PostgreSQL 示例通过精简适配器借用连接池；它不会初始化 Titan DI，也不会启动守护进程。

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

`--config path/to/config.ts` 用于选择其他配置文件。默认子命令为 `status`；检查操作绝不会应用迁移。`--daemon` 显式选择守护进程的注册表与数据库，不能与 `--config` 同时使用。`--to NAME` 应用包含目标在内的前缀迁移；`--steps N` 仅对 `down` 有效。无效或冲突的参数会在打开数据库之前直接失败。

当检测到定义变更、文件缺失**或未知校验和**时，`verify` 会以退出码 2 退出。操作成功时退出码为 0；其他失败情况均返回非零退出码，并附带原因与恢复指引。JSON 输出遵循 Omnitron 常规的 `{ ok, data }` / `{ ok: false, error, diagnostic }` 契约。

直接通过 CLI 执行迁移写入要求具备独立生命周期控制权。在已纳管的控制器上，请使用[后端 Schema 计划](./cli.md#backend-replacement)来执行守护进程的 Schema 变更。对于提供包级迁移脚本的独立生态，`omnitron infra migrate --dry-run` 会按依赖顺序列出解析后的包。

## 保障与限制 {#guarantees-and-limits}

| 机制 | 行为 |
| --- | --- |
| 执行引擎 | Kysera 掌控单一执行引擎，包括 CLI 与 Titan 兼容 API |
| PostgreSQL 锁定 | 由单个固定连接持有咨询锁并执行迁移；单连接池即可工作 |
| 默认原子性 | 每条迁移主体、历史记录行与校验和一同提交 |
| 批量原子性 | `transactionMode: 'batch'` 将整次操作作为一个整体提交；要求支持事务并在出错时中止 |
| 检查操作 | `status`、`inspect` 与试运行不会创建表，也不会接管历史记录 |
| 完整性 | SQL 定义自带内容摘要；自定义回调必须提供稳定的 `checksum` |
| 回滚 | 若缺少定义或缺少 `down` 处理程序，会在执行任何回滚前拒绝整个计划 |
| 重试 | 出现不明确的（ambiguous）连接失败后不会盲目重试；应先检查持久化历史记录 |
| 资源清理 | 命令会关闭其自身持有的连接，并同时保留操作失败与清理失败信息 |

新的守护进程 PostgreSQL 与本地 SQLite 迁移执行均通过同一引擎记录校验和。较早的过程式守护进程定义带有声明的 SHA-256 源码摘要，并在 CI 中与不可变源文件进行核对；转译与安装路径不会改变这些摘要。新的 SQL 定义使用 `defineSqlMigration` 直接从 SQL 内容派生摘要。

全新数据库必须依次通过 `omnitron --json migrate up --daemon` 与 `omnitron --json migrate verify --daemon`。不含校验和的旧日志行仍保持 `unverified` 状态：无论是检查操作还是再次执行 `up`，都不会凭空伪造历史完整性或替换已记录的执行时间。添加校验和声明不会重写现有的迁移主体与历史记录。使用这些声明更新守护进程时，要求 guardian 支持[受检元数据过渡](./backend-handoff.md#checksum-metadata-on-existing-migrations)。候选 CLI 会在更改生命周期状态之前报告旧版 guardian；这与应用 Schema 迁移或采纳历史哈希属于相互独立的步骤。

PostgreSQL 与 SQLite 支持事务性的 Schema 变更。MySQL 的 DDL 可能会隐式提交，因此批量模式会拒绝 MySQL。SQLite 没有跨进程咨询锁：并发写入可能会因 busy 错误而失败。请串行化部署并显式处理该失败情况。持有驱动连接池的进程必须同时监听其异步错误事件以及被拒绝的查询 Promise。

批量模式接收根数据库句柄，而非调用方自持的事务。插件完成钩子会在整批提交之后运行。`MigrationHookError.applied` 表示尽管观察者失败，数据库变更已经提交：切勿为了修复观察者而重新运行迁移主体。

## 接入现有应用 {#adopt-an-existing-application}

保留已部署的迁移日志（journal）、版本名称、校验和编码与锁标识。不要创建第二个迁移日志，也不要仅凭表已存在来推断迁移是否执行过。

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

文本锁标识使用 PostgreSQL `hashtext`，与此前使用 `pg_advisory_xact_lock(hashtext(...))` 的应用兼容。在滚动部署期间请保持该标识不变。新应用使用内联校验和与单调递增的 `execution_order`；现有迁移日志必须显式配置为匹配其实际表结构。如果请求的排序列不存在，适配器会拒绝执行。PostgreSQL 的历史记录查找遵循连接的 `search_path`；显式指定的 `schema` 会将迁移日志固定到该 Schema。配置的校验和附属存储仅在写入时创建；检查操作绝不会创建它。自定义 `MigrationHistory` 方法可在不重新实现执行、事务或锁定的前提下适配现有的存储约束。

没有校验和的历史记录行处于**未验证（unverified）**状态，不能证明源码未发生变更。在复核已应用的产物之后，请使用运行器显式提供的 `adoptChecksums()` 或 `baseline(names)` API。两者都会获取迁移锁，且都不会覆盖已有的摘要。`baseline` 会在不运行迁移主体的情况下记录执行状态，因此需要确凿依据证明当前 Schema 已经匹配。

`createHardenedRunner` 与 `runMigrationCli` 为现有部署保留了此前的 Titan 迁移日志、锁及函数源码校验和格式。其首次使用即信任（trust-on-first-use）与回滚漂移行为仍作为兼容策略保留；新应用应使用 `createMigrationRunner`。旧版错误构造函数以 `LegacyMigrationLockError` 和 `LegacyMigrationChecksumError` 导出。

## 栈归属迁移 {#stack-owned-migrations}

仅存在数据库依赖并不意味着获得 Schema 变更授权。请通过应用别名声明一个迁移所有者；数据库名称与包目录可以不同：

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

单个绑定可以直接是一个对象而非数组。`MigrationBinding` 类型从 `@omnitron-dev/omnitron` 导出。每个模块均导出如上所示的现有 `defineMigrationConfig`。其历史记录适配器、校验和编码与锁保持彼此独立；数组用于指定执行顺序，而非合并迁移日志。

`config` 相对于应用声明的 `cwd`。常规的包构建必须在其编译产物中输出 `releaseConfig`。选定的本地发布版与远程部署均会使用已验证产物中的该确切成员。若成员缺失、发生变更或路径越界，则会拒绝执行；导入的别名保留其生产者的包归属。不会回退到源码检出目录或其他迁移器。

同一份规范化计划同时驱动本地启动、远程部署与诊断。在资源置备之前，本地栈会校验归属权、路径以及解析后的连接目标。在建立第一个迁移连接之前，会在隔离的子进程中导入每个配置并解析其定义。定义工厂必须仅负责加载定义；连接创建由 `connect()` 负责。随后通过应用自身 SDK 中的 `executeMigrationOperation` 执行迁移。SQL 与连接回调在运行时仍有可能失败；预检并不能保证迁移必然成功。

配置会收到完整解析后的 `DATABASE_URL`，包括 TLS 与会话选项。其中的数据库路径必须与声明的数据库一致。查询选项不能替换 URL 中的主机、端口、数据库或凭据。若同一解析目标存在冲突的所有者，则会拒绝该计划。托管密钥库解析仍属于栈现有环境契约的一部分；机密信息绝不会作为命令参数传递。

在选择迁移所有者之前，迁移准备阶段会对照栈中的每个应用校验 `settings.appEnv`。非迁移应用可以拥有各自的环境覆盖配置；但若出现未知的应用名称，仍会拒绝该计划。每个选中的迁移器仅接收其自身解析后的应用环境（包括托管密钥），而不会接收其他栈成员的环境。

在执行任何程序之前，会先完成所有请求程序的准备。迁移失败会阻止候选应用的激活，且中断的迁移绝不会自动重试。此前已提交的注册表仍保持已提交状态：跨注册表或跨数据库之间不存在全局事务。在决定如何恢复之前，请结合向后兼容的 Schema 变更、备份以及 `status`/`verify` 进行检查。

远程栈上的显式迁移所有者必须位于唯一且无歧义的节点上，并先于消费方执行。若多个所有者分散在不同节点上，会在资源置备前被拒绝：当前的部署路径不具备全局迁移屏障。多副本应用不会被静默缩减为任意一个迁移所有者。

### 现有脚本 {#existing-scripts}

`migrate: true` 保留了传统的 `src/database/migrate.ts` → `dist/database/migrate.js` 程序约定，并以数据库名称作为其应用别名。对于这种兼容写法，省略或设为根目录的 `cwd` 会保留 `apps/<database>`；若声明了其他 `cwd`，则以声明的为准。该脚本接收 `DATABASE_URL` 以及原生产者带有应用前缀的连接字段。此旧版契约无法保留 URL 查询选项，因此会直接拒绝携带查询选项的 URL，而不是丢弃 TLS 或路由设置。此前从未实际控制执行行为的 `migrationDir` 也会被拒绝，并提示改用显式绑定。

未配置或设为 `false` 表示不执行迁移。远程节点不再根据 `DATABASE_URL` 或传统脚本的存在与否来推断权限。旧版布尔绑定仅描述各节点的本地数据库；对于共享数据库，请使用显式所有者。非所有者的节点分配绝不会对其控制器的服务进行资源置备或迁移。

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

# 5. Review and execute prepared local release migrations with a per-program ledger:
omnitron --json infra migrate --stack sample/dev --release <release-id> --ledger migration-ledger.json --dry-run
omnitron --json infra migrate --stack sample/dev --release <release-id> --ledger migration-ledger.json \
  --review <migration-digest> --request-id <operation-uuid>
```

添加 `--release <id> --ledger <file>`（每个迁移程序对应一个有序 JSON 数组，上限 512 KiB）会路由至 `OmnitronProject.reviewReleaseMigrations` 与 `migrateRelease`：对照保留的 PostgreSQL 绑定逐一校验每个程序账本，审查至多一处只读网关挂载变更（`gatewayTransition`、`activationAuthorized: false`），在关闭应用*之前*报告活跃资源冲突（并在执行前立即复核），且仅在可证明已退役的 PostgreSQL 容器（`retiredBackup`）上允许经审查的未知转储绕过。

仅执行裸命令 `omnitron infra migrate --stack <project>/<stack>`（未提供 `--dry-run`、`--status`，或同时提供 `--review <sha256>` 与 `--request-id <uuid>`）会在打开任何数据库连接之前被拒绝。复用已有的 `--request-id` 绝不会重放迁移；请改用 `--status <uuid>` 检查其状态。可选参数 `[app]` 可将审查或执行范围缩小至单个应用别名。只要回执中的 `state` 不是 `succeeded`，`--status` 就会以非零状态码退出。

在没有注册栈迁移策略的独立生态中，若不带 `--stack`，`omnitron infra migrate [app] [--dry-run]` 会解析带有 `migrate` 脚本的工作区包，并按依赖顺序对每个包执行一次 `pnpm run migrate`。显式声明 `migrate: false` 策略时，绝不会回退到工作区脚本。

控制台与 CLI 的栈诊断会在不执行配置、也不打开数据库连接的前提下展示所有者与程序可用性。数据库访问权限、Schema 兼容性与迁移完成状态仍是相互独立的证据。运行时工作进程应通过只读运行器 API 检查其所需的 Schema，而不是在启动时应用 DDL。

## 在首次写入前检查回退发行版 {#post-write-recovery}

假设新发行版添加了一个列并开始向其写入数据。先前运行的应用可能不再能识别已存储的数据行。请在安排演练之前审查三个已签发的发行版。

| 角色 | 问题 |
| --- | --- |
| `incumbent` | 当前是哪个发行版在承载流量？ |
| `candidate` | 拟议的发行版新增了哪些迁移文件？ |
| `recovery` | 在开始写入后，哪个回退发行版可以保留这段历史？ |

服务端入口点 `@omnitron-dev/omnitron/recovery-review` 会读取本地 Git 源码、清单与归档。该辅助函数会返回需要在 QA 中检查的迁移路径。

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

将 `registeredRoot` 作为绝对物理配置目录传入，并将包含静态负载在内的完整产物别名列表作为 `apps` 传入。每个角色都需要各自的 `release`、`manifestSha256`、`storeRoot` 和 `sourceRoot`。请使用已签发的清单字节以及与已注册项目具有相同配置前缀的干净源码检出。

不匹配结果可以识别出未记录的文件、缺失的源码或已更改的校验和。请保留原始清单并调查受影响的角色。`reviewHistoricalMigrationScope` 可以解释受支持打包器的历史生产者边界，但它并不授予任何部署权限。

同一个 `@omnitron-dev/omnitron/recovery-review` 入口点还导出了用于离线认证期间的处理程序恢复与记录验证辅助函数：

- `prepareHandlerRecovery(request)` 和 `stageHandlerRecoveryInputs(request, staging)` 用于跨三个角色验证并暂存处理程序变更输入。
- `reviewHandlerRecovery(request, proof)` 会对照捕获的重放证据（`HandlerReplayEvidence`）检查已暂存的恢复计划。
- `reviewEsbuildInputs(request)` 用于跨发行版产物验证已固定的 esbuild 配置文件输入（`EsbuildProfile`、`EsbuildPins`）。
- `verifyRecoveryTranscript(input)` 会对照预期认证结果（`RecoveryQualificationExpected`）验证已记录的恢复转录记录。

即使源码审查通过，数据兼容性问题依然存在。请在隔离的 QA 环境中运行恢复认证 Pipeline，演练新的写入操作，并用回退发行版检验这些数据行。保留成功的运行 ID 和探测提交。请参阅[发行版证据要求](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/README.md#check-three-issued-releases-offline)。

## 经审查的增量 PostgreSQL 迁移与数据所有者 {#reviewed-additive-postgres-migrations}

常规的 `preserve` 和 `seamless` 部署检查会拒绝向迁移历史中追加内容。若要跨越不可变的当前运行发行版 **A**（incumbent）、已准备的候选发行版 **B** 以及一个独立的已准备回退发行版 **C**（与 B 共享迁移历史和静态文件，同时能够处理由 B 写入的数据）应用经审查的增量 PostgreSQL 迁移，请将 `pnpm exec xec migrate-release` 与接收端上独立安装的 PostgreSQL 数据所有者配合使用。

### 前置条件 {#reviewed-additive-prerequisites}

- 分离的应用数据库登录凭据和迁移数据库登录凭据，且对所有写入方具有外部控制能力。
- 控制器上已验证的还原点和审计存储。
- 由经审查的 Pipeline 定义生成并在登记（enrollment）前经过检查的隔离完整及中断 QA 演练证据（包括重放）。
- 现有部署在显式登记之前会保留其当前的迁移策略；CLI 无法在主机上注册数据所有者。

### 操作员工作流 {#reviewed-additive-workflow}

1. **暂存相同 SDK 的回退发行版（需要时）：**使用 `pnpm exec xec recovery-handlers --dry-run`（随后使用 `--review <digest>`）将基于提交 B 经审查的 TypeScript 处理程序替换暂存到私有 Git 引用（`refs/omnitron/recovery/handlers-<review>`）中，使用 `xec recovery-export` 导出，并使用 `xec recovery-issue` 签发。使用来自 `@omnitron-dev/omnitron/recovery-review` 的 `reviewRegistryCliRelease` 独立验证当前运行版本的历史迁移程序。
2. **认证发行版集合：**`pnpm exec xec migrate-release plan` 会为发行版 A、B、C 以及 protocol-3 探测提交编写手动 Pipeline 定义（当使用处理程序增量时，需在 `plan`、`enrollment`、`review` 和 `apply` 中一致地添加 `--approval` 和 `--approval-sha256`）。
3. **导出并比较登记输入：**QA Pipeline 成功后，在绑定主机的数据所有者之前，`pnpm exec xec migrate-release enrollment` 会导出认证摘要和所有者指纹（`deploymentAuthorized: false`）。
4. **审查并应用：**运行 `pnpm exec xec migrate-release review`，检查返回的 `digest`，然后携带 `--review <digest>` 和全新的小写 `--operation-id <uuid>` 执行 `pnpm exec xec migrate-release apply`。

| 处置结果 | 含义 |
| --- | --- |
| `accepted` | 候选版 B 通过了验证并达到稳定就绪状态（连续 `3` 个健康窗口）。 |
| `returned` | 当前运行版 A 在原始已验证模式上恢复运行，或者回退发行版 C 在升级后的模式上通过了验证。 |
| `cancelled` | 初始写入方栅栏被拒绝，并附带未发生变更的证明。 |
| `held` | 不存在已证明的下一步操作；保留预留状态并通过 `xec migrate-release status --operation-id <uuid>` 进行检查。 |

### 数据所有者 API — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` 导出了已登记接收端使用的主机侧 PostgreSQL 数据所有者原语（通过位于 `$OMNITRON_HOME/migration-owner/owner.sock` 下的私有 `0600` Unix 套接字提供 `OmnitronPreservedDataOwner`）：

| 导出项 | 职责 |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | 将已批准的 `MigrationContext`（`qualification`、`layout`）、操作 UUID、`MigrationDataHost` 和 `PostgresMigrationStore` 绑定到本地经身份验证的 Netron 所有者套接字 |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | 跨数据库对 PostgreSQL 写入方角色施加栅栏并读取屏障状态 |
| `PostgresMigrationStore` / `observePostgresMigration` | 持久化持久命令回执、验证按月分区并观测物理模式与历史状态 |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | 执行经审查的保留迁移转换并计算规范的 SHA-256 审查摘要 |
| `reviewRegistryCliRelease` | 对照源码、SDK 与锁文件固定版本（`RegistryCliReleaseRequest`）验证注册表签发的历史迁移程序 |

有关故障模式、对账规则和恢复边界，请参阅[已安装数据所有者契约](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/PRESERVED-MIGRATIONS.md)。

## 编程使用与职责边界 {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` 是 CLI 的可复用操作层。它负责连接清理并返回完整性信息。直接运行器暴露了 `up`、`upTo`、`down`、`reset`、`inspect`、`baseline` 和 `adoptChecksums`。`createMigrationRunnerWithPlugins` 在不改变执行引擎的前提下添加了生命周期钩子。在运行器当前连接上执行参数化 SQL 时请使用 `migrationSqlClient(db)`。`loadMigrationFiles(directory)` 与兼容 CLI 共用 Node 文件加载器，并保留显式导出的校验和。`migrationLockKey(databaseName)` 为启动钩子复现了该 CLI 的历史锁标识；请在所有入口点之间保持相同的标识。

Kysera 保持可独立安装，并负责持久化机制。Titan 添加了依赖注入（DI）、连接生命周期和环境事务上下文。Omnitron 添加了运维默认值、命令与诊断功能。应用程序负责模式变更和特定于领域的数据转换。Console 消费 RPC 结果；它没有迁移引擎，也绝不持有数据库凭据。

有关恢复和通知投递，请参阅[运维诊断](diagnostics.md)。

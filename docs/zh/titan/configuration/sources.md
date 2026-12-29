---
sidebar_position: 2
id: "zh/titan/configuration/sources"
slug: "/zh/docs/titan/configuration/sources"
title: "配置源"
description: "文件、环境变量、命令行参数、内联对象、远程 HTTP——引入配置的全部方式。"
locale: "zh"
canonicalId: "titan/configuration/sources"
canonicalSha256: "660e7aa43c8e084f"
---

# 配置源 {#configuration-sources}

每个配置源生成一个部分配置对象。多个配置源会合并在一起，它们的并集就是应用最终看到的完整配置。

下面的结构就是来自 `@omnitron-dev/titan/module/config` 的实际 `ConfigSource` 联合类型：

```typescript
type ConfigSource =
  | IFileConfigSource
  | IEnvironmentConfigSource
  | IArgvConfigSource
  | IObjectConfigSource
  | IRemoteConfigSource;
```

## 五种内置配置源类型 {#five-built-in-source-types}

### 文件 — JSON / YAML / TOML / INI / .env {#file--json--yaml--toml--ini--env}

```typescript
{
  type:     'file',
  path:     'config/default.yaml',
  format?:  'json' | 'yaml' | 'toml' | 'ini' | 'env',  // auto-detected if omitted
  encoding?: 'utf8',
  transform?: (data) => data,
  optional?: false,
}
```

在启动时读取文件。如果未指定 `format`，则会根据文件扩展名自动检测格式。

> 虽然 `format` 类型接受 `'toml' | 'ini'`，但当前的 `ConfigLoaderService` 仅解析 `json`、`yaml`、`env` 和 `properties`——传入 `toml` 或 `ini` 会在加载时抛出异常。在加载器支持这些格式之前，请使用受支持的格式。

#### `optional` 容忍什么 {#what-optional-forgives}

`optional: true` 表示文件可以缺失，但并不表示文件可以出错。

路径缺失时会返回 `{}` 并继续启动，这正是该选项的设计初衷——例如大多数机器上都没有、且被 git 忽略的 `config/local.yaml`。但如果文件存在却无法使用（内容无法解析、不支持的 `format`、路径不可读），无论是否设置了 `optional`，都会抛出异常。

这条界线就划在加载器本就执行的检查上：文件存在性检查。过去，可选 YAML 文件中的拼写错误会像文件缺失一样被直接跳过，导致应用使用默认配置启动，却没有任何提示表明被要求读取的文件已被忽略。这正是 `optional` 最无法承受的故障，因为编写该文件的运维人员会以为它已经生效。

代码通过加载器将错误标记为 `malformed` 来区分这两种情况，而不是通过匹配错误消息文本，因此即使提示措辞发生变化，这一行为也不会改变。

### 环境变量 {#environment-variables}

```typescript
{
  type:      'env',
  prefix?:   'APP_',
  separator?: '__',                                   // for nested paths
  transform?: 'lowercase' | 'uppercase' | 'camelCase' | (key, value) => any,
}
```

匹配 `prefix` 的环境变量会转换为配置键。当设置 `separator: '__'` 时，`APP_DATABASE__URL` 会转换为 `database.url`。

### 命令行参数 {#argv}

```typescript
{
  type:    'argv',
  prefix?: '--app-',
}
```

读取命令行标志参数。

### 内联对象 {#inline-object}

```typescript
{
  type: 'object',
  data: { port: 3000, debug: true },
}
```

注意字段名是 `data`（而不是 `value`）。它是一个字面量对象，适合存放不值得单独建文件的默认配置。

### 远程 HTTP {#remote-http}

```typescript
{
  type:    'remote',
  url:     'https://config.internal/my-app',
  headers?: { Authorization: 'Bearer …' },
  timeout?: 5_000,
  retry?:   3,
}
```

每次调用 `load()` / `reload()` 时获取一次配置（**不会**定期轮询）。`ConfigLoaderService.loadRemote()` 的默认配置为 `timeout: 5_000` 毫秒和 `retry: 3` 次重试，在遇到 `5xx`、`408`、`429`、`AbortError` 及瞬时网络错误时，会采用 200 毫秒至 2 秒的指数退避加抖动策略。

## 配置源顺序 {#source-ordering}

```mermaid
flowchart LR
  S1[file: default.yaml] --> Merge[deep merge]
  S2[file: local.yaml] --> Merge
  S3[env: APP_*] --> Merge
  S4[argv: --app-*] --> Merge
  Merge --> Validate{schema?}
  Validate -- valid --> Ready[(loaded config)]
  Validate -- invalid --> Throw[/throw TitanError BAD_REQUEST/]
```

配置源按列出顺序合并（深度合并——对于每个叶子键，后者覆盖前者）：

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

当自然顺序不方便表达优先级时，也可以在基础接口 `IConfigSource` 上显式指定 `priority`。

## 常规配置源布局 {#conventional-source-layout}

一种常见模式如下：

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [
    { type: 'file', path: 'config/default.yaml' },
    { type: 'file', path: 'config/local.yaml', optional: true },
    { type: 'env',  prefix: 'APP_' },
  ],
})
```

- `default.yaml` —— 提交到 git，存放合理的默认值。
- `local.yaml` —— 被 git 忽略，用于开发者本地覆盖。
- `APP_*` 环境变量 —— 用于生产环境密钥和动态基础设施参数。

特定环境的文件（如 `production.yaml` 等）可以通过添加一个额外配置源来加载，其 `path` 在启动时根据应用的环境检测结果计算得出。

## 自定义配置源 {#custom-sources}

可以通过继承 `ConfigLoaderService`，或者实现 `IConfigSource` 并配合注册垫片来提供自定义加载器。这两者均从 `@omnitron-dev/titan/module/config` 导出。

## 反模式 {#anti-patterns}

- **将密钥放入提交到 git 的文件中。** `config/default.yaml` 不应包含生产密钥。请改用环境变量或密钥管理器。
- **根据用户输入动态拼接配置路径。** 这会引入配置注入漏洞。请仅使用静态路径或来自受信任源的值。
- **庞大的单体配置文件。** 一个 500 行的 `default.yaml` 很难理清结构。请按领域拆分为多个文件并分别加载。

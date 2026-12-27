---
sidebar_position: 2
id: "zh/titan/configuration/sources"
slug: "/zh/docs/titan/configuration/sources"
title: "配置源"
description: "文件、环境变量、命令行参数、内联对象与远程端点——载入配置的每一种方式。"
locale: "zh"
canonicalId: "titan/configuration/sources"
canonicalSha256: "3d8f8abe5159fac7"
---

# 配置源 {#configuration-sources}

配置源会生成一个局部配置对象。多个配置源会相互合并，应用最终看到的是它们的并集。

以下类型定义取自 `@omnitron-dev/titan/module/config` 中实际的 `ConfigSource` 联合类型：

```typescript
type ConfigSource =
  | IFileConfigSource
  | IEnvironmentConfigSource
  | IArgvConfigSource
  | IObjectConfigSource
  | IRemoteConfigSource;
```

## 五种内置配置源类型 {#five-built-in-source-types}

### 文件 —— JSON / YAML / TOML / INI / .env {#file--json--yaml--toml--ini--env}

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

在启动时读取文件。如果未指定 `format`，将根据文件扩展名自动检测格式。

> `format` 类型接受 `'toml' | 'ini'`，但当前的 `ConfigLoaderService` 仅解析 `json`、`yaml`、`env` 和 `properties`——传入 `toml`/`ini` 会在加载时抛出异常。在加载器支持这些格式之前，请使用受支持的格式。

#### `optional` 宽容的情况 {#what-optional-forgives}

`optional: true` 表示文件可以**缺失**，但并不表示文件可以**出错**。

路径不存在时会返回 `{}` 并继续启动，这正是该选项的设计初衷——例如已被 git 忽略、大多数机器上并不存在的 `config/local.yaml`。但如果文件**已存在**却无法使用——例如内容无法解析、使用了不受支持的 `format` 或路径不可读——则无论是否设置 `optional`，都会抛出异常。

这条界线就划在加载器原本执行判断的地方：存在性检查。过去，可选 YAML 文件中的拼写错误会像文件缺失一样被直接跳过，导致应用使用默认配置启动，却没有任何提示表明原本指定读取的文件已被忽略。这正是 `optional` 最不能容忍的故障，因为编写该文件的运维人员会以为它正在生效。

这两种情况在代码中是通过加载器将错误标记为 `malformed` 来区分的，而不是通过匹配错误消息文本，因此即使文案发生变化也不会影响该行为。

### 环境变量 {#environment-variables}

```typescript
{
  type:      'env',
  prefix?:   'APP_',
  separator?: '__',                                   // for nested paths
  transform?: 'lowercase' | 'uppercase' | 'camelCase' | (key, value) => any,
}
```

匹配 `prefix` 的环境变量会转化为配置键。当 `separator: '__'` 时，`APP_DATABASE__URL` 会变为 `database.url`。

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

请注意属性名是 `data`（而非 `value`）。这是一个字面量对象，适用于无需单独建文件的默认配置。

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

从 URL 拉取配置。定期重新拉取的具体行为由实现定义，请查阅 `ConfigLoaderService` 源码了解当前行为。

## 配置源排序 {#source-ordering}

```mermaid
flowchart LR
  S1[file: default.yaml] --> Merge[deep merge]
  S2[file: local.yaml] --> Merge
  S3[env: APP_*] --> Merge
  S4[argv: --app-*] --> Merge
  Merge --> Validate{schema?}
  Validate -- valid --> Frozen[(frozen config)]
  Validate -- invalid --> Throw[/throw TitanError BAD_REQUEST/]
```

配置源按列表中的先后顺序进行合并（深度合并——对于每个叶子键，后者覆盖前者）：

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

当自然顺序不便满足需求时，也可以在基础 `IConfigSource` 上显式指定 `priority`。

## 常规配置源布局 {#conventional-source-layout}

一种常见模式：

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

- `default.yaml` —— 纳入 git 版本控制，存放合理的默认值。
- `local.yaml` —— 被 git 忽略，存放开发者的本地覆盖配置。
- `APP_*` 环境变量 —— 存放生产环境密钥及动态基础设施参数。

可以通过添加额外的配置源来加载特定环境的文件（如 `production.yaml` 等），其 `path` 在启动时根据应用的环境检测结果动态计算得出。

## 自定义配置源 {#custom-sources}

可以通过继承 `ConfigLoaderService`，或实现 `IConfigSource` 并配合注册垫片（registration shim）来提供自定义加载器。配置源接口与加载器位于 `@omnitron-dev/titan/module/config/config-loader.service.ts`。

## 反模式 {#anti-patterns}

- **将密钥保存在提交到 git 的文件中。** `config/default.yaml` 不应包含生产环境密钥，请改用环境变量或密钥管理器。
- **从用户输入构造动态配置路径。** 这会引发配置注入漏洞，请仅使用静态路径或来自受信任来源的值。
- **庞大的单体配置文件。** 一个 500 行的 `default.yaml` 很难理清和维护，请按领域拆分为多个文件并分别加载。

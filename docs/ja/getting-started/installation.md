---
sidebar_position: 1
id: "ja/getting-started/installation"
slug: "/ja/docs/getting-started/installation"
title: "インストール"
description: "必要なパッケージのみをインストールします。サーバーサイドの Netron は Titan に同梱されており、ブラウザー用クライアントは別パッケージとして提供されています。"
locale: "ja"
canonicalId: "getting-started/installation"
canonicalSha256: "a6b76cb4f9a99193"
---

# インストール {#installation}

[プロジェクトレジストリ](./package-registry.md#project)を `https://registry.omnitron.dev/` に設定してください。このレジストリは Omnitron パッケージを配信し、サードパーティの依存関係をプロキシします。サインインなしでインストールできます。

以下からパッケージを選択するか、[クイックスタート](./quickstart.md)を実行してください。

| 用途 | パッケージ | 提供される機能 |
| --- | --- | --- |
| サービスの実行 | `@omnitron-dev/titan` | HTTP、WebSocket、TCP、Unix ソケットに対応したサーバーサイド Netron |
| ブラウザーからの呼び出し | `@omnitron-dev/netron-browser` | あらゆる UI フレームワークで利用可能なクライアント |
| React フックの追加 | `@omnitron-dev/netron-react` | ブラウザー用クライアント向けのプロバイダー、フック、キャッシュ連携 |
| プロセスとスタックの管理 | `@omnitron-dev/omnitron` | CLI およびデーモン |

## 前提条件 {#prerequisites}

| ツール | バージョン | 理由 |
| ---- | ------- | --- |
| **Titan 用 Node.js** | 22+ | クイックスタートでコアの Titan サービスを実行するために使用します。 |
| **Lumen、`netron-react`、`testing` 用 Node.js** | 22.12+ | Lumen パッケージ、`titan-lumen`、`netron-react`、および `@omnitron-dev/testing` で `engines.node: ">=22.12.0"` が宣言されています。 |
| **Omnitron 用 Node.js** | 22.x では 22.14+、23.x では 23.6+、または 24+ | デーモンと CLI は、ネイティブの Node-API 10 バインディング経由で SQLite を使用します。 |
| **pnpm** | 12.31.0 | プラットフォームのチェックアウトに含まれる `packageManager` の指定バージョンを使用してください。ドキュメントサイトには独自の指定があります。クイックスタートでは npm を使用します。 |
| **TypeScript** | 7.x ネイティブコンパイラ | ソースビルドではネイティブ `tsc` を使用します。Compiler API を利用するライブラリは、固定された TypeScript 6 互換パッケージを使用します。 |
| **Bun**（任意） | 1.2+ | Titan アプリ（`engines.bun: ">=1.2.0"`）は Bun 上で動作できますが、Omnitron デーモンには Node が必要です。 |
| **Deno**（任意） | 2.x | Titan アプリは Deno 上で動作できますが、Omnitron デーモンには Node が必要です。 |
| **Docker**（任意） | latest | `omnitron infra` によるプロビジョニングに必要です。 |

## バックエンド — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

バックエンドフレームワークです。**Titan サービスを構築するために必要なパッケージはこれだけです。** すべてのトランスポートを含むサーバーサイドの Netron はすでに同梱されています。

```bash
pnpm add @omnitron-dev/titan
```

サブパスインポート（いずれも単一の `@omnitron-dev/titan` パッケージの一部であるため、どれでも使用できます）：

```typescript
// Core framework:
import { Application, Module, Service, Injectable }
  from '@omnitron-dev/titan';

// Lifecycle interfaces. The root exports OnInit and OnDestroy only;
// the other two come from the application subpath:
import { OnInit, OnDestroy }   from '@omnitron-dev/titan';
import { OnStart, OnStop }     from '@omnitron-dev/titan/application';

// Server-side Netron API. The auth managers live under their own
// subpath — `netron` itself does not re-export them:
import { Netron } from '@omnitron-dev/titan/netron';
import { AuthenticationManager, AuthorizationManager }
  from '@omnitron-dev/titan/netron/auth';

// Per-transport server (each can be enabled independently):
import { HttpTransport }      from '@omnitron-dev/titan/netron/transport/http';
import { WebSocketTransport } from '@omnitron-dev/titan/netron/transport/websocket';
import { TcpTransport }       from '@omnitron-dev/titan/netron/transport/tcp';
import { UnixTransport }      from '@omnitron-dev/titan/netron/transport/unix';

// Server-side HTTP middleware. Authentication is a factory, and the
// built-ins (rate limiting among them) are static methods on one class:
import { createAuthMiddleware, NetronBuiltinMiddleware }
  from '@omnitron-dev/titan/netron/transport/http/middleware';

// Multi-backend (server-side):
import { MultiBackendClient, createMultiBackendClient }
  from '@omnitron-dev/titan/netron/multi-backend';

// Built-in modules:
import { ConfigModule } from '@omnitron-dev/titan/module/config';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';

// DI container primitives (advanced):
import { Container, createToken } from '@omnitron-dev/titan/nexus';

// Validation (`@Validate` is a decorator — see below):
import { z, Contract } from '@omnitron-dev/titan/validation';

// Typed errors:
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

// Decorators. The root re-exports only the nine DI ones; every
// other decorator — @Public, @Validate, @Auth, @Cache,
// @RateLimit, @Memoize, @Retry — is available ONLY from here:
import { Public, Validate, Memoize, Retry, Timeout }
  from '@omnitron-dev/titan/decorators';
```

ブラウザーや React クライアントと共有するディスクリプタについては、コントラクトパッケージに `@omnitron-dev/netron-protocol` を追加し、そこから `ServiceDescriptor` をインポートしてください。ディスクリプタは、ワイヤ名およびバージョンとサービスインターフェースを対応付けます。[サービスコントラクト](../titan/netron/services.md)

公開されている Titan のエントリポイントには以下のものがあります。

| サブパス | 内容 |
| ------- | -------- |
| `@omnitron-dev/titan` | `Application`、`startApp` / `createApp` / `createModule` / `defineModule` / `createToken`、および `/decorators` から再エクスポートされる 9 つのデコレーター（`Service`、`Injectable`、`Inject`、`Optional`、`Singleton`、`Transient`、`Module`、`PostConstruct`、`PreDestroy`）。すべてのルートインポートでは**ありません** — `@Public`、`@Validate`、`@Auth`、`@Cache`、`@RateLimit`、`@Memoize` などは `/decorators` にのみ存在します |
| `@omnitron-dev/titan/application` | `Application.create`、および `OnInit` / `OnStart` / `OnStop` / `OnDestroy` インターフェース |
| `@omnitron-dev/titan/lifecycle` | ライフサイクルの*内部機構*：`LifecycleController`、`LifecycleTimeoutError`、`PreparedWork`、`PreparedOperation`、`bucketOf`、`LifecyclePhase`。実装するインターフェースは `/application` にあります |
| `@omnitron-dev/titan/decorators` | すべてのコアデコレーター（`@Service`、`@Public`、`@Validate`、`@Memoize` など） |
| `@omnitron-dev/titan/netron` | **サーバー Netron API** — ピア、サービス、ディスクリプタ |
| `@omnitron-dev/titan/netron/transport/http` | HTTP サーバートランスポート |
| `@omnitron-dev/titan/netron/transport/websocket` | WebSocket サーバートランスポート |
| `@omnitron-dev/titan/netron/transport/tcp` | TCP サーバートランスポート |
| `@omnitron-dev/titan/netron/transport/unix` | Unix ソケットサーバートランスポート |
| `@omnitron-dev/titan/netron/transport/http/middleware` | HTTP トランスポートミドルウェア（認証、レート制限など） |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`、JWT 検証、RLS コンテキストマッピング |
| `@omnitron-dev/titan/netron/multi-backend` | マルチバックエンドのサーバーサイドルーティング |
| `@omnitron-dev/titan/nexus` | DI コンテナープリミティブ |
| `@omnitron-dev/titan/validation` | zod 再エクスポート（`z`）、`Contract` / `contract` / `ContractBuilder`、`checkResponseCompatibility`、`ValidationEngine`、`ValidationMiddleware`。`@Validate` は `/decorators` にあります |
| `@omnitron-dev/titan/module/config` | `ConfigModule`（組み込み） |
| `@omnitron-dev/titan/module/logger` | `LoggerModule`（組み込み） |
| `@omnitron-dev/titan/module/rls` | RLS デコレーター |
| `@omnitron-dev/titan/errors` | `Errors` ファクトリー + `TitanError` |
| `@omnitron-dev/titan/diagnostics` | ランタイム診断スナップショットと検査ヘルパー |
| `@omnitron-dev/titan/types` | 公開されている型専用エクスポート |
| `@omnitron-dev/titan/utils` | 内部ユーティリティ |
| `@omnitron-dev/titan/tracing` | OpenTelemetry スタイルのトレーシングプリミティブ |

すべてのサブパスでツリーシェイキングが機能します。本番バンドルには必要な最小限の範囲のみがインポートされます。

## オプションのバックエンドモジュール {#backend-modules-optional-14-packages}

アプリケーションで使用するモジュールをインストールし、Titan 用に選択したリリースとバージョンを揃えておいてください。たとえば、Readiness プローブを公開し時系列データを記録するアプリケーションでは、health モジュールと metrics モジュールを一緒にインストールできます。

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

[Titan モジュールカタログ](../titan/modules)には、公開されているパッケージ、その統合ポイント、および必要となる追加ドライバーが一覧表示されています。

## ブラウザー用クライアント — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**ブラウザー向けのフレームワーク非依存 RPC クライアントです。** バニラ JS、React、Vue、Svelte、Solid、Angular、Lit、Web Worker 内のプレーン JS、Electron レンダラーなど、あらゆるフロントエンドで動作します。

```bash
pnpm add @omnitron-dev/netron-browser
```

直接使用する例（フレームワークなし）：

```typescript
import { createClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url:       'https://api.example.com',
  transport: 'http',                       // 'http' | 'websocket'
});

await client.connect();

// Type-safe service proxy (type from your shared types package):
import type { UsersService } from '@your-app/contracts';
const users = client.service<UsersService>('users');
const user  = await users.findById('u_42');
```

主な機能：

- 自動再接続機能を備えた HTTP + WebSocket トランスポート。
- ミドルウェアパイプライン（認証、認証エラー、CSRF、ロギング、タイミング、エラー変換）。
- トークンリフレッシュとタブ間同期を備えた `AuthenticationClient`。
- マルチバックエンドルーティング用の `BackendPool`。
- stale-while-revalidate 対応の LRU キャッシュ。
- サーバーからそのままの形で往復する型付きエラー。

サブパス：

| サブパス | 内容 |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | ルート — `createClient`、`watchAuthScope`、`AuthenticationClient`、トークンストレージおよびトランスポート |
| `@omnitron-dev/netron-browser/client` | `NetronClient`、`HttpClient`、`HttpRefusalError`、`WebSocketClient`、`BackendPool` |
| `@omnitron-dev/netron-browser/client/backend` | トランスポートごとの遅延読み込みを備えた `BackendClient` |
| `@omnitron-dev/netron-browser/client/multi-backend` | トランスポートごとの遅延読み込みを備えた `MultiBackendClient` および `createMultiBackendClient` |
| `@omnitron-dev/netron-browser/client/http` | `HttpClient` スタンドアロン HTTP トランスポートクライアント |
| `@omnitron-dev/netron-browser/client/websocket` | `WebSocketClient` スタンドアロン WebSocket トランスポートクライアント |
| `@omnitron-dev/netron-browser/middleware` | すべての組み込みミドルウェアおよび `errorStatus` |
| `@omnitron-dev/netron-browser/errors` | 型付きエラー階層（`NetronError`、`TitanError`、`ErrorCode`、`Errors`、`toTitanError`；`HttpRefusalError` はルートおよび `/client` から型としてエクスポートされます） |
| `@omnitron-dev/netron-browser/packet` | ワイヤパケットのエンコーダー / デコーダーおよび型 |
| `@omnitron-dev/netron-browser/types` | クライアント、認証、トランスポート、およびマルチバックエンドの TypeScript 型 |
| `@omnitron-dev/netron-browser/utils` | ブラウザー用クライアントのヘルパー |

→ 完全なリファレンス：[netron-browser](../frontend/netron/browser.md)

### このパッケージが不要なケース {#when-youd-skip-this}

- クライアントがブラウザーではない場合。別の Titan アプリ（Node / Bun / Deno）の内部では、`@omnitron-dev/titan/netron` を直接使用してください — サーバー API と Node クライアント API は同じ形式を共有しています。

## React バインディング — `@omnitron-dev/netron-react`（React アプリ専用） {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**`netron-browser` 上に構築された React フック、プロバイダー、およびキャッシュ連携機能です。** フロントエンドで React を使用している場合**のみ**インストールしてください。

```bash
pnpm add @omnitron-dev/netron-react
```

`@omnitron-dev/netron-react` は `@omnitron-dev/netron-browser` を直接の依存関係（および `react` / `react-dom` `>=18.0.0 || >=19.0.0` をピア依存関係）として宣言しています。アプリケーションから直接インポートする場合（たとえば `AuthenticationClient` やトランスポートサブパスなど）は、ご自身の `package.json` にも `@omnitron-dev/netron-browser` を追加してください。

```tsx
import { NetronReactClient, NetronProvider, useService }
  from '@omnitron-dev/netron-react';

const client = new NetronReactClient({ url: 'https://api.example.com' });

function App() {
  return <NetronProvider client={client}>...</NetronProvider>;
}

function UserCard({ id }: { id: string }) {
  const users = useService<UsersService>('users');
  const { data, isLoading } = users.findById.useQuery([id]);
  return isLoading ? <Skeleton /> : <div>{data?.email}</div>;
}
```

提供する主な機能：

- `useQuery` / `useMutation` / `useSubscription` / `useInfiniteQuery` / `useQueries` / `useService`
- `<NetronProvider>` / `<MultiBackendProvider>`
- `<AuthProvider>` + `<AuthGuard>` + `<GuestGuard>` + `useAuth`
- `<NetronDevtools>`（現在は `@omnitron-dev/netron-react/devtools` からエクスポートされる `null` を返すプレースホルダー）
- テスト用の `TestNetronProvider`

→ 完全なリファレンス：[netron-react](../frontend/netron/react.md)

### Vue / Svelte / Solid / Angular / Lit の場合 {#for-vue--svelte--solid--angular--lit}

`@omnitron-dev/netron-browser` を直接使用してください。クライアントオブジェクトはフレームワークに関係なく同一のメソッドを備えているため、お使いのフレームワークのリアクティブプリミティブ（例：Vue の `reactive`、Svelte ストア、Solid シグナル）でラップして利用できます。

コミュニティ製の `netron-vue` / `netron-svelte` パッケージが提供されれば、`netron-react` の API をそのまま再現できるでしょう。それらが公開されるまでは、`netron-browser` の直接 API がどのフレームワークでも動作します。

## デザインシステム — `@omnitron-dev/prism`（オプション・React） {#design-system--omnitron-devprism-optional-react}

50 以上の MUI v9 コンポーネント、スキーマ対応フォーム、テーマを提供します。MUI v9 が React ベースであるため、**React 専用**です。

```bash
pnpm add @omnitron-dev/prism
```

→ 完全なリファレンス：[Prism](../frontend/prism)

## ドキュメント公開 — Lumen（オプション） {#documentation-publishing--lumen}

```bash
pnpm add @omnitron-dev/lumen @omnitron-dev/lumen-ast @omnitron-dev/lumen-ui
# Optional Docusaurus migration CLI and Titan-hosted document services:
pnpm add -D @omnitron-dev/lumen-migrate
pnpm add @omnitron-dev/titan-lumen
```

→ 完全なリファレンス：[Lumen の概要](../lumen/overview.md)

## ユーティリティ（オプション） {#utilities-optional}

内部で使用されており、再利用可能な 6 つのフレームワーク非依存パッケージ：

```bash
pnpm add @omnitron-dev/access         # dependency-free roles, permission catalogs and compiled checks
pnpm add @omnitron-dev/common         # type predicates, promise helpers, data structures
pnpm add @omnitron-dev/cuid           # collision-resistant URL-safe IDs
pnpm add @omnitron-dev/eventemitter   # async event emitter (parallel/serial/reduce)
pnpm add @omnitron-dev/msgpack        # MessagePack + native JS types (Date, Map, Set, …)
pnpm add @omnitron-dev/kb             # knowledge-base framework (server-side)
```

→ 完全なリファレンス：[ユーティリティ](../utilities)

## テストユーティリティ（開発専用） {#testing-utilities-dev-only}

```bash
pnpm add -D @omnitron-dev/testing
```

単一ソースから Node + Bun + Deno に対応するクロスランタイムテストプリミティブです。→ [テスト](../testing)

## スーパーバイザー（オプトイン） — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

アプリケーションスーパーバイザー + CLI + Web コンソール + MCP サーバーです。**オプションです。** 単一の Titan アプリでは手狭になった場合にのみインストールしてください — [Titan と Omnitron の比較](../foundations/titan-vs-omnitron.md)を参照してください。

プロジェクトローカルの CLI として使用する場合は、構成済みのワークスペースにパッケージをインストールしてください。サービスを起動する前にバージョンを確認してください。

```bash
pnpm add -D @omnitron-dev/omnitron
pnpm exec omnitron --version
```

グローバルコマンドとして使用する場合は、レジストリを明示的に指定してください。

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --version
```

→ 完全なリファレンス：[Omnitron](../omnitron/overview.md)

## インストールマトリクス — 一般的な構成 {#install-matrices--common-setups}

### バックエンド専用サービス（RPC サーバー、フロントエンドなし） {#backend-only-service-rpc-server-no-frontend}

```bash
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth
```

HTTP + WS + TCP + Unix トランスポートを備えたサーバーサイド Netron はすでに `titan` に含まれているため、追加インストールは不要です。

### バックエンド + ブラウザー用クライアント（任意のフロントエンドフレームワーク） {#backend--browser-client-any-frontend-framework}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Browser (works for Vue / Svelte / Solid / Angular / Lit / vanilla):
pnpm add @omnitron-dev/netron-browser
```

### バックエンド + React フロントエンド {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Frontend (React-specific):
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### オペレーター監視付きのフルプラットフォーム {#full-operator-supervised-platform}

```bash
pnpm add -D @omnitron-dev/omnitron
```

### サービス間通信（Titan アプリ間の呼び出し） {#service-to-service-one-titan-app-calling-another}

クライアントパッケージは不要です。呼び出し元で `@omnitron-dev/titan/netron` を直接使用してください — API は同じです：

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

// A logger is required; `create` also starts it, which `connect` needs.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('tcp://other-service:4001');
const users  = await peer.queryInterface<UsersService>('users@1.0.0');
```

## 動作確認 {#verify}

```bash
pnpm list @omnitron-dev/titan --depth 0
node --input-type=module -e "import { Application } from '@omnitron-dev/titan'; console.log(Application.name)"
```

Omnitron の場合：

```bash
omnitron --version
omnitron ping
```

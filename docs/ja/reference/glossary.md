---
sidebar_position: 2
id: "ja/reference/glossary"
slug: "/ja/docs/reference/glossary"
title: "用語集"
description: "スタック全体で使用されるすべての用語と相互参照です。"
locale: "ja"
canonicalId: "reference/glossary"
canonicalSha256: "ede9d3828a67cfd5"
---

# 用語集 {#glossary}

スタック全体で使用される用語です。相互参照が付いており、クリックすると詳細ページへ移動できます。

## A {#a}

**Application** — `Application.create(module, options)` によって作成される Titan のルートオブジェクトです。DI コンテナ、Netron トランスポート、およびライフサイクルフックを所有します。
→ [Application](../titan/application)

**`@Auth(opts)`** — `@omnitron-dev/titan/decorators` が提供するメソッドデコレーターで、ロール／権限／ポリシーによって Netron RPC 呼び出しを制限します。
`@Auth({ roles: ['admin'] })` のように使用します。（`@omnitron-dev/titan-auth` では別途 `@RequireAuth` / `@RequireRole` デコレーターが提供されています。）
→ [Netron 認証](../titan/netron/authentication.md)

**`AuthenticationClient`** — ブラウザー側の認証状態マネージャーです（`@omnitron-dev/netron-browser` から提供）。トークンの保存、自動リフレッシュ、タブ間の同期を行います。
→ [netron-browser 認証](../frontend/netron/auth.md)

**Autoscaler** — `titan-pm` に組み込まれたワーカープールのスケーラーです。CPU、キューの深さ、メモリーに基づいて `instances` を調整します。
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — リトライ試行間の指数関数的遅延です。`computeBackoff()` が共通のプリミティブとして提供されています。

**`BackendPool`** — `MultiBackendClient`（`createMultiBackendClient`）がバックエンドの遅延初期化、ヘルス／ドレイン状態、およびライフサイクル管理に使用する基盤のコネクションプールマネージャーです（`MultiBackendClient` は `ServiceRouter` を介してサービス名パターンにより Netron サーバーへ呼び出しをルーティングします）。
→ [マルチバックエンド](../frontend/netron/multi-backend.md)

**Block** — Prism の高レベル複合コンポーネントです。`AuthBlock`（`AuthBlock.Login`、`AuthBlock.Register` など）、`<DashboardBlock>`、`<DataGridBlock>` があります。
→ [Prism ブロック](../frontend/prism/blocks.md)

**Bootstrap** — `defineSystem({...})` をエクスポートするアプリごとのエントリーポイントです。オーケストレーターがこれをインポートしてアプリのプロセス・トポロジーを把握します。
→ [設定](../omnitron/configuration.md)

## C {#c}

**Cache key** — `useQuery` で使用される `[service, method, args]` のキーです。引数は deep-equal で比較されます。

**`@Cacheable`** — `titan-cache` にメソッドの戻り値をメモ化します。

**`cuid`** — 衝突耐性のある URL セーフな ID ジェネレーターです。
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — N 回連続で失敗すると遮断状態（トリップ）になり、クールダウン期間中はフェイルファストで即座に失敗させます。ハーフオープン状態では 1 回のプローブで回復を確認します。
→ [ブラウザー・クライアント / Fluent HTTP インターフェース](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — `bootstrap` / `defineSystem()` を使わずに単一のスタンドアロンスクリプトをフォークする、レガシーなアプリ単位の起動モードです（`mode: 'classic'`、`entry.script`）。`defineSystem()` を読み込みプロセス単位およびプールされたワーカーを監視する **bootstrap mode**（`mode: 'bootstrap'`、`entry.bootstrap`）と対比されます。

**Cluster** — リーダー選出と状態レプリケーションを備えた Omnitron デーモンの集合です。**fleet**（リーダー選出なし）とは異なります。
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — HMAC を介して短命なアクセストークンを長命なリフレッシュトークン ID に紐づける JWT クレームです。リフレッシュチェーンがローテーションすると、アクセストークンを即座に無効化します。

**Codegen** — サーバーとクライアント間の変換ステップです（例：OpenAPI → TS、protobuf → TS）。このスタックではコード生成（Codegen）を**一切**使用しません。

**Container** — プロバイダーを解決してキャッシュする DI レジストリです。Nexus プリミティブ上に構築されています。

**Container identity check** — アプリのモジュールがインポートする `Container` クラスが、物理的にデーモン側のクラスと同一であることを保証する起動時ガードです。バージョンが異なる場合、原因不明の失敗ではなく明示的なエラーを発生させます。

**Contextual injection** — 同一の DI トークンに対して、リクエストコンテキスト（マルチテナント、マルチ環境）ごとに異なるプロバイダーを選択する仕組みです。

**Contract** — TypeScript のサービスインターフェースです。サーバーとクライアント間の契約（コントラクト）を表します。

## D {#d}

**Daemon** — 長時間稼働する Omnitron スーパーバイザープロセスです。常時稼働しており、その他すべて（CLI、Web アプリ）は一時的な存在です。
→ [デーモン](../omnitron/daemon.md)

**Decorator** — TypeScript のメタデータ構文です。`@Service`、`@Public`、`@Inject` などがあり、DI と Netron の構文体系を駆動します。
→ [デコレーター・カタログ](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — `omnitron.config.ts` 内でエコシステム（アプリ、スタック、インフラ、監視構成）を宣言する関数です。

**`defineSystem(definition)`** — アプリごとの `bootstrap.ts` 内でプロセス・トポロジー（`IProcessEntry[]`）を宣言する関数です。

**DI** — 依存性注入（Dependency Injection）です。コンテナがコンストラクターまたは `@Inject(token)` で宣言された依存関係を解決します。

**Discovery** — サービスディスカバリー・プリミティブ（`titan-discovery`）です。ハートビートを備えた Redis ベースのレジストリで、マルチ Pod に対応しています。

**DLQ** — デッドレターキュー（Dead-letter queue）です。配信に失敗した通知は、手動確認のためにここへ送られます。

**DTO** — データ転送オブジェクト（Data Transfer Object）です。RPC メソッドが返す型付きの構造データです。

## E {#e}

**Ecosystem** — トップレベルのプロジェクト設定（`omnitron.config.ts`）です。アプリ、スタック、監視構成、インフラを定義します。

**Edge** — ユーザーの近くで短命なリクエストを処理するランタイムです（Cloudflare Workers、Deno Deploy など）。Omnitron デーモンではサポートされていません（Node 専用）。

**Event-bus** — サービス間のイベント配信機構です。`titan-events` はプロセス内バスを提供し、`titan-notifications` はプロセス間での永続的な配信を追加します。

## F {#f}

**Fan-out architecture** — 1 つの ID 管理アプリと N 個の専門アプリが JWT と Redis セッションレジストリを共有する、本番環境向けの構成パターンです。

**`<Field>`** — Prism の RHF（React Hook Form）連携フォームフィールド名前空間です（`Field.Text`、`Field.Select` など）。`zodResolver` および任意の `<SchemaProvider>` ローカライズ済みバリデーションビルダーと組み合わせて使用します。

**Fleet** — エイリアスでアドレス指定されるリモートデーモンのインベントリです。**cluster**（リーダー選出機能を追加したもの）とは区別されます。

**`forFeature(...)`** — `forRoot` の後に機能ごとの追加設定（リポジトリ、インジケーター、名前付きクライアントなど）を登録するモジュールファクトリです。

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** — トップレベルのモジュールファクトリです。それぞれ同期設定と非同期設定に使用します。

**`forWorker(...)`** — （プロデューサー Pod ではなく）ワーカー Pod 向けの `titan-notifications` 専用ファクトリです。

## G {#g}

**Gateway** — Omnitron にバンドルされている OpenResty/Lua リバースプロキシです。スタックごとにプロビジョニングされ、Lua メンテナンスモードをサポートします。

**Glossary** — このページです。

## H {#h}

**Health probe** — サービスのステータスを返す Live/Ready チェックです。`titan-health` インジケーターによって動作します。

**Hook** — `IAppDefinition` / `IProcessEntry` に宣言されるライフサイクルコールバックです（`beforeStart`、`afterStart`、`onHealthCheck` など）。

## I {#i}

**Infrastructure subsystem** — Postgres / Redis / S3 / カスタムコンテナ向けの Omnitron の宣言的プロビジョナーです。
→ [インフラストラクチャ](../omnitron/infrastructure.md)

**`@Inject(token)`** — トークンベースの解決対象としてパラメーターまたはプロパティをマークする DI デコレーターです。

**`@Injectable()`** — DI によるインスタンス化が可能なクラスであることを示すクラスデコレーターです。

**`IProcessEntry`** — `defineSystem` 内のプロセスごとの仕様です。正確に 1 つのフォーク（または `instances > 1` の場合は N 個のフォーク）になります。

## J {#j}

**JWKS** — JSON Web Key Set です。RS256 JWT の検証に使用される公開鍵セットで、URL 経由でローテーションされます。

**JWT** — JSON Web Token です。デフォルトの認証クレデンシャルです。

## K {#k}

**Kb** — `omnitron kb mcp` を支えるナレッジベースフレームワークです。
→ [kb](../utilities/kb.md)

**Kysera** — `titan-database` に同梱されている Kysely + プラグイン群です。RLS、論理削除（soft-delete）、タイムスタンプ、監査ログ（audit）を提供します。

## L {#l}

**L1 / L2 cache** — 2 層キャッシュです。L1 はプロセス内（LRU/LFU）、L2 は Redis 内（永続）に配置されます。

**Leader election** — クラスターモード向けの PostgreSQL リースベースの調停機構です（`discovery: 'postgres'`、`leaseTtlMs` のデフォルトは 15 秒、`heartbeatInterval` のデフォルトは 2 秒）。

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy` の順で実行されます（`onInit`/`onDestroy` はプロバイダー、`onStart`/`onStop` は `@Module` クラスおよび `Application` フックで動作します）。

**Logger** — pino ベースの構造化ロガーです。組み込みモジュールとして提供されます。

**Lua maintenance flag** — Redis 内のゲートウェイ単位のトグルです。切り替えると再起動なしで 503 とメンテナンスページを返します。

**Lumen** — ドキュメントコンパイラおよび公開システムです（`@omnitron-dev/lumen`、`lumen-ast`、`lumen-ui`、`lumen-migrate`、`titan-lumen`）。
→ [Lumen の概要](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol です。AI エージェントがツールを検出して呼び出すための標準プロトコルです。Omnitron の MCP サーバーは 62 個の型付きツール（51 個のデーモンツール + 11 個の KB ツール）を公開しています。
→ [MCP](../omnitron/mcp.md)

**MessagePack** — バイナリシリアライズ形式です。Netron のデフォルトのワイヤーフォーマットであり、Date / Map / Set / BigInt / Error をそのまま保持します。
→ [msgpack](../utilities/msgpack.md)

**Middleware** — 呼び出しごとに差し込み可能なフックです。pre-request / post-response / error の 3 つのステージがあります。
→ [ミドルウェア](../frontend/netron/middleware.md)

**Module** — 構成の基本単位です。`@Module({...})` を付与したクラスで、providers + imports + exports を宣言します。

**Module-worker mode** — 各 `IProcessEntry` を独立したフォークとして起動し、そのプロセスのモジュールファイルのみをインポートするアプリ単位の起動モードです。**classic mode** と対比されます。

## N {#n}

**Nexus** — Titan が使用するカスタム DI コンテナです。クラストークンベースであり、コンテキスト依存注入（contextual injection）をサポートします。

**Netron** — Titan の RPC プレーンです。同一の `@Service` を 4 種類のトランスポート上で利用できます。→ [Netron](../titan/netron)

**Node** — Node.js プロセス、またはフリートノード（マシン）のいずれかを指します。文脈によって区別されます。

**`NodeInfo`** — Discovery におけるノードごとのメタデータです。ID、アドレス、サービス一覧、タイムスタンプを含みます。

## O {#o}

**`OmnitronDaemon`** — デーモンの主要な RPC サービスです。start/stop/restart/scale/inspect/watch など 32 個のメソッドを備えています。
→ [サービスリファレンス](../omnitron/services-reference.md)

**Operator** — CLI / コンソール / MCP を通じてプラットフォームを操作する人間またはエージェントです。また、中間の RBAC ロール（`viewer < operator < admin`）も指します。

**Orchestrator** — デーモン内部のサブシステムで、アプリごとの起動処理（bootstrap ローダー、ts-compiler、file-watcher、dependency-resolver など）を担当します。
→ [オーケストレーター](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Power-of-two-choices 負荷分散アルゴリズムです。ランダムに 2 つのワーカーを選び、負荷の低い方へディスパッチします。ほぼ最適な負荷分散を実現します。

**PaaS** — Platform-as-a-Service です。Fly.io / Railway / Render などを指します。

**`@PostConstruct`** / **`@PreDestroy`** — メソッドに付与するライフサイクルデコレーターです。

**`@Process()`** — クラスを `titan-pm` ワーカープロセスとしてマークします。

**`@Public()`** — Netron（コア）ではメソッドの公開、titan-auth では認証バイパス、titan-pm ではワーカー IPC のマーカーとして機能します。インポート元によって区別される、効果の異なる 3 つのデコレーターです。

**Pillar** — スタックの最上位レイヤーです。Titan、Netron、Prism、Lumen、Omnitron から成ります。

**`<PrismProvider>`** — Prism コンポーネントのルートプロバイダーです。MUI テーマやスナックバーなどをセットアップします。

## Q {#q}

**Query cache** — QueryCache 上に構築された netron-react の React 対応キャッシュです。`useQuery` / `useMutation` を支えます。

## R {#r}

**RBAC** — ロールベースアクセス制御（Role-Based Access Control）です。viewer、operator、admin の 3 つの組み込みロールがあります。

**Reconciler** — インフラストラクチャ・サブシステムのループ処理です。宣言されたサービスと実際のコンテナを比較し、作成 / 再作成 / 再起動 / 削除を行います。

**RLS** — 行レベルセキュリティ（Row-Level Security）です。Postgres の機能であり、`titan-database` の Kysera プラグインが SQL レイヤーでテナント分離を強制します。

**Route** — RPC においては該当概念なし（URL ではなくサービスがメソッドを所有するため）。Web アプリにおいては react-router-dom のパスを指します。

## S {#s}

**Sandbox** — コンテキストごとに分離された DI スコープです。マルチテナントのリクエスト処理に使用されます。

**Schema-aware form** — Prism の `<SchemaProvider>` + `<Field>` パターンです。スキーマに基づいて入力タイプ、必須項目、制約が決定されます。

**Service** — `@Service('name@version')` を付与したクラスです。Netron 経由で `@Public()` メソッドを公開します。

**Service descriptor** — サービスに関するランタイムメタデータ（名前、バージョン、メソッド、スキーマ）です。`getServiceDescriptor` によって返されます。

**Session** — ユーザー認証セッションです。`@omnitron-dev/titan-auth/preset/shared-session` を使用する Titan アプリでは、セッション ID が Redis の `omni:session:{sid}` に保存され、削除によって即座に失効できます。Omnitron Console/デーモンの人間ユーザー用セッションは PostgreSQL（`omnitron_sessions`）に保存されます。

**Stack** — プロジェクト内の名前付き環境（dev / staging / prod）です。それぞれ独自のインフラ上書き設定を持てます。

**Stale-while-revalidate** — 古い（stale）データを返しつつバックグラウンドで再検証・更新するキャッシュ戦略です。`titan-cache` ではこの名前のオプションが宣言されていますが、現在の実装ではまだ使用されていません。

## T {#t}

**TTL** — 有効期限（Time-to-live）です。キャッシュエントリ、セッションレコード、ディスカバリーのハートビートに使用されます。

**`titan-X`** — 個別にインストール可能な公式ワークスペースパッケージです（例：`titan-auth`、`titan-cache`）。

**Topology** — クロスプロセスのサービスメッシュを制御する、プロセスごとの `expose` / `access` 宣言です。

**Transport** — ワイヤーフォーマットです。Netron は HTTP、WS、TCP、Unix の 4 種類に対応しています。

**Tutorial** — 6 ステップのウォークスルーです。
→ [チュートリアル](../tutorial)

## U {#u}

**Unix socket** — ローカルの IPC メカニズムです。Omnitron デーモンのデフォルトの管理プレーン（`~/.omnitron/daemon.sock`）として使用されます。

**Uptime bar** — Web アプリでノードごとに表示される 90 日間の緑・黄・赤の稼働状況ビジュアライゼーションです。

## V {#v}

**`@Validate({ input: schema })`** — `ValidationMiddleware` が参照する Zod バリデーションメタデータを付与するメソッドデコレーターです（`ValidationMiddleware` は `@omnitron-dev/titan/validation` の `ValidationError` をスローします）。Netron の自動ワイヤバリデーションではクラスレベルの `@Contract(...)` を使用し、`TitanError`（`ErrorCode.INVALID_ARGUMENT`）をスローします。

**Viewer** — 最も権限が低い RBAC ロールです。読み取り専用で、list / inspect / status / metrics / health / logs の操作のみ許可されます。

## W {#w}

**WAL** — 先行書き込みログ（Write-Ahead Log）です。`titan-telemetry-relay` が永続的なバッファリングに使用します。

**Worker pool** — P2C ロードバランシングを備えたマルチインスタンスのプロセスグループです。`titan-pm` によって管理されます。

## Z {#z}

**Zod** — スキーマライブラリです。バリデーション、設定、コントラクト型全体で使用され、`@omnitron-dev/titan/validation` から再エクスポートされています。

**Zero codegen** — このスタックの特徴的な特性であり、サーバーとクライアント間でコード生成を行わず、TypeScript コンパイラのみを信頼できる唯一の情報源（Single Source of Truth）とします。

## 関連項目 {#see-also}

- [パッケージリファレンス](./packages.md) — すべての npm パッケージ
- [アーキテクチャ](../foundations/architecture.md) — 各コンポーネントの位置付け
- [比較](../comparison.md) — 他の選択肢との文脈における用語比較

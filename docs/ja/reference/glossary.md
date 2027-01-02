---
sidebar_position: 2
id: "ja/reference/glossary"
slug: "/ja/docs/reference/glossary"
title: "用語集"
description: "スタック全体で使用されるすべての用語と相互参照です。"
locale: "ja"
canonicalId: "reference/glossary"
canonicalSha256: "a5fc44c09cb1c7a7"
---

# 用語集 {#glossary}

スタック全体で使用される用語の一覧です。相互参照が付いているため、リンクをクリックして詳細なページへ移動できます。

## A {#a}

**Application** — `Application.create(module, options)` によって作成される、Titan のルートオブジェクトです。DI コンテナ、Netron トランスポート、およびライフサイクルフックを所有します。
→ [Application](../titan/application)

**`@Auth(opts)`** — ロール、権限、またはポリシーによって Netron RPC 呼び出しをゲート制御する `@omnitron-dev/titan/decorators` のメソッドデコレーターです。例: `@Auth({ roles: ['admin'] })`。（`@omnitron-dev/titan-auth` には、これとは別に `@RequireAuth` / `@RequireRole` デコレーターが用意されています。）
→ [Netron 認証](../titan/netron/authentication.md)

**`AuthenticationClient`** — ブラウザ側の認証状態マネージャー（`@omnitron-dev/netron-browser` 提供）です。トークンの保存、自動更新、タブ間の同期を行います。
→ [netron-browser 認証](../frontend/netron/auth.md)

**Autoscaler（オートスケーラー）** — `titan-pm` に組み込まれたワーカープールのスケーラーです。CPU、キュー深度、メモリに基づいて `instances` を調整します。
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff（バックオフ）** — リトライ試行間の指数関数的遅延です。`computeBackoff()` が共有プリミティブとして提供されています。

**`BackendPool`** — `MultiBackendClient`（`createMultiBackendClient`）が使用する下位の接続プールマネージャーであり、バックエンドの遅延初期化、ヘルス／ドレイン状態、およびライフサイクルを管理します（`MultiBackendClient` は `ServiceRouter` を介してサービス名パターンにより Netron サーバーへ呼び出しをルーティングします）。
→ [マルチバックエンド](../frontend/netron/multi-backend.md)

**Block（ブロック）** — `AuthBlock`（`AuthBlock.Login`、`AuthBlock.Register` など）、`<DashboardBlock>`、`<DataGridBlock>` といった高レベルの Prism 複合コンポーネントです。
→ [Prism ブロック](../frontend/prism/blocks.md)

**Bootstrap（ブートストラップ）** — `defineSystem({...})` をエクスポートするアプリ単位のエントリポイントです。オーケストレーターがこれをインポートし、アプリのプロセス・トポロジーを把握します。
→ [設定](../omnitron/configuration.md)

## C {#c}

**Cache key（キャッシュキー）** — `useQuery` における `[service, method, args]` の配列です。`args` はディープイコールで比較されます。

**`@Cacheable`** — `titan-cache` でメソッドの戻り値をメモ化するためのデコレーターです。

**`cuid`** — 衝突耐性のある URL セーフな ID ジェネレーターです。
→ [cuid](../utilities/cuid.md)

**Circuit breaker（サーキットブレーカー）** — N 回連続で失敗するとトリップ（遮断）し、クールダウン期間中はフェイルファストします。その後、1 回のプローブ実行でハーフオープン状態に移行します。
→ [ブラウザクライアント / Fluent HTTP インターフェース](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode（クラシックモード）** — `bootstrap` / `defineSystem()` を使用せず、単一のスタンドアロンスクリプトをフォークするレガシーのアプリ単位起動モード（`mode: 'classic'`、`entry.script`）です。`defineSystem()` を読み込んでプロセス単位およびプールされたワーカーを監視する **bootstrap mode**（`mode: 'bootstrap'`、`entry.bootstrap`）と対比されます。

**Cluster（クラスター）** — リーダー選出と状態レプリケーションを備えた Omnitron デーモンの集合です。**fleet**（リーダー選出なし）とは異なります。
→ [クラスター + フリート](../omnitron/cluster.md)

**`cnf.fp`** — 有効期限の短いアクセストークンを、HMAC を介して有効期限の長いリフレッシュトークン ID に紐付ける JWT クレームです。リフレッシュチェーンがローテーションされると、アクセストークンを即座に無効化します。

**Codegen（コード生成）** — サーバーとクライアント間の変換ステップ（例: OpenAPI → TS、protobuf → TS）です。このスタックではコード生成を**一切**使用しません。

**Container（コンテナ）** — プロバイダーを解決してキャッシュする DI レジストリです。Nexus プリミティブ上に構築されています。

**Container identity check（コンテナ同一性チェック）** — アプリのモジュールがインポートする `Container` クラスが、デーモンのものと物理的に同一のクラスであることを保証する起動時ガードです。バージョンが異なる場合、原因不明の障害ではなく明示的なエラーを発生させます。

**Contextual injection（コンテキストインジェクション）** — 同じ DI トークンに対して、リクエストコンテキスト（マルチテナント、マルチ環境）ごとに異なるプロバイダーを選択する仕組みです。

**Contract（コントラクト）** — TypeScript のサービスインターフェースであり、サーバーとクライアント間の契約（コントラクト）を表します。

## D {#d}

**Daemon（デーモン）** — 常駐型の Omnitron スーパーバイザープロセスです。常に稼働しており、それ以外の要素（CLI、Web アプリなど）は一時的な存在です。
→ [デーモン](../omnitron/daemon.md)

**Decorator（デコレーター）** — TypeScript のメタデータ構文（`@Service`、`@Public`、`@Inject` など）です。DI と Netron の文法を駆動します。
→ [デコレーターカタログ](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — `omnitron.config.ts` 内でエコシステム（アプリ、スタック、インフラストラクチャ、監視）を宣言する関数です。

**`defineSystem(definition)`** — アプリごとの `bootstrap.ts` 内でプロセス・トポロジー（`IProcessEntry[]`）を宣言する関数です。

**DI** — 依存性注入（Dependency Injection）です。コンストラクタまたは `@Inject(token)` で宣言された依存関係をコンテナが解決します。

**Discovery（ディスカバリー）** — サービスディスカバリーのプリミティブ（`titan-discovery`）です。ハートビート機能を備えた Redis バックエンドのレジストリであり、マルチ Pod に対応しています。

**DLQ** — デッドレターキュー（Dead-letter queue）です。配信に失敗した通知は、手動検査のためにここに格納されます。

**DTO** — データ転送オブジェクト（Data Transfer Object）です。RPC メソッドによって返される型付きの構造体です。

## E {#e}

**Ecosystem（エコシステム）** — 最上位のプロジェクト設定（`omnitron.config.ts`）です。アプリ、スタック、監視、インフラストラクチャを一覧定義します。

**Edge（エッジ）** — ユーザーの近くで短命なリクエストを処理するために設計されたランタイム（Cloudflare Workers、Deno Deploy）です。Omnitron デーモンではサポートされていません（Node 専用です）。

**Event-bus（イベントバス）** — サービス間のイベント配信機構です。`titan-events` はプロセス内バスを提供し、`titan-notifications` はプロセス間での永続的な配信を追加します。

## F {#f}

**Fan-out architecture（ファンアウトアーキテクチャ）** — 1 つの認証・アイデンティティアプリと N 個の専門アプリが JWT と Redis セッションレジストリを共有する本番環境向けの構成形態です。

**`<Field>`** — Prism の RHF バインド済みフォームフィールドの名前空間（`Field.Text`、`Field.Select` など）です。`zodResolver` および任意の `<SchemaProvider>` ローカライズ済みバリデーションビルダーと組み合わせて使用します。

**Fleet（フリート）** — エイリアスでアドレス指定されるリモートデーモンのインベントリです。（リーダー選出を追加する）**cluster** とは区別されます。

**`forFeature(...)`** — `forRoot` の後に、機能ごとの追加設定（リポジトリ、インジケーター、名前付きクライアント）を追加するモジュールファクトリです。

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** — 最上位のモジュールファクトリです。同期設定と非同期設定をそれぞれ行います。

**`forWorker(...)`** — （プロデューサー Pod ではなく）ワーカー Pod 向けの `titan-notifications` 固有のファクトリです。

## G {#g}

**Gateway（ゲートウェイ）** — Omnitron にバンドルされている OpenResty/Lua ベースのリバースプロキシです。スタックごとにプロビジョニングされ、Lua によるメンテナンスモードをサポートします。

**Glossary（用語集）** — このページです。

## H {#h}

**Health probe（ヘルスプローブ）** — サービスのステータスを返す Live / Ready チェックです。`titan-health` インジケーターによって動作します。

**Hook（フック）** — `IAppDefinition` / `IProcessEntry` 上で宣言されるライフサイクルコールバック（`beforeStart`、`afterStart`、`onHealthCheck` など）です。

## I {#i}

**Infrastructure subsystem（インフラストラクチャサブシステム）** — Postgres / Redis / S3 / カスタムコンテナ向けの、Omnitron の宣言的プロビジョナーです。
→ [インフラストラクチャ](../omnitron/infrastructure.md)

**`@Inject(token)`** — トークンベースの解決対象としてパラメーターまたはプロパティをマークする DI デコレーターです。

**`@Injectable()`** — クラスを DI でインスタンス化可能としてマークするクラスデコレーターです。

**`IProcessEntry`** — `defineSystem` におけるプロセスごとの仕様です。厳密に 1 つのフォーク（または `instances > 1` の場合は N 個のフォーク）になります。

## J {#j}

**JWKS** — JSON Web Key Set です。RS256 JWT の検証に使用される公開鍵セットであり、URL によってローテーションされます。

**JWT** — JSON Web Token です。デフォルトの認証クレデンシャルです。

## K {#k}

**Kb** — `omnitron kb mcp` を支えるナレッジベースフレームワークです。
→ [kb](../utilities/kb.md)

**Kysera** — `titan-database` に同梱されている Kysely とプラグイン群（RLS、論理削除、タイムスタンプ、監査ログ）です。

## L {#l}

**L1 / L2 cache（L1 / L2 キャッシュ）** — 2 層キャッシュです。L1 はプロセス内（LRU/LFU）、L2 は Redis（永続）です。

**Leader election（リーダー選出）** — クラスターモード向けの PostgreSQL リースベースのコーディネーションです（`discovery: 'postgres'`、`leaseTtlMs` のデフォルトは 15 秒、`heartbeatInterval` のデフォルトは 2 秒）。

**Lifecycle（ライフサイクル）** — `onInit` → `onStart` → `onStop` → `onDestroy` の流れです（`onInit`/`onDestroy` はプロバイダー上、`onStart`/`onStop` は `@Module` クラスおよび `Application` フック上で動作します）。

**Logger（ロガー）** — pino ベースの構造化ロガーであり、組み込みモジュールです。

**Lua maintenance flag（Lua メンテナンスフラグ）** — Redis 内のゲートウェイレベルトグルです。これを切り替えることで、再起動せずにメンテナンスページ付きの 503 を返すことができます。

**Lumen** — ドキュメントコンパイラおよび公開システムです（`@omnitron-dev/lumen`、`lumen-ast`、`lumen-ui`、`lumen-migrate`、`titan-lumen`）。
→ [Lumen の概要](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol です。AI エージェントがツールを発見して呼び出すための標準規格です。Omnitron の MCP サーバーは 62 個の型付きツール（51 個のデーモンツール + 11 個の KB ツール）を公開しています。
→ [MCP](../omnitron/mcp.md)

**MessagePack** — バイナリシリアライゼーション形式です。Netron のデフォルトのワイヤフォーマットであり、Date / Map / Set / BigInt / Error を保持します。
→ [msgpack](../utilities/msgpack.md)

**Middleware（ミドルウェア）** — 呼び出しごとに差し込み可能なフックです。リクエスト前（pre-request）、レスポンス後（post-response）、エラー時（error）の 3 つのステージがあります。
→ [ミドルウェア](../frontend/netron/middleware.md)

**Module（モジュール）** — 構成の基本単位です。`@Module({...})` を付与したクラスであり、providers + imports + exports を宣言します。

**Module-worker mode（モジュールワーカーモード）** — 各 `IProcessEntry` がそのプロセスのモジュールファイルのみをインポートする独立したフォークになる、アプリ単位の起動モードです。**classic mode** と対比されます。

## N {#n}

**Nexus** — Titan が使用するカスタム DI コンテナです。クラストークンベースであり、コンテキストインジェクションをサポートします。

**Netron** — Titan の RPC プレーンです。同一の `@Service` を 4 つのトランスポート上で公開できます。→ [Netron](../titan/netron)

**Node** — Node.js プロセス、またはフリートノード（マシン）のいずれかを指します。文脈によって区別されます。

**`NodeInfo`** — ディスカバリーにおけるノードごとのメタデータ（ID、アドレス、サービス、タイムスタンプ）です。

## O {#o}

**`OmnitronDaemon`** — デーモンの主要な RPC サービスです。start/stop/restart/scale/inspect/watch など 32 個のメソッドを備えています。
→ [サービスリファレンス](../omnitron/services-reference.md)

**Operator（オペレーター）** — CLI / コンソール / MCP を介してプラットフォームを操作する人間またはエージェントです。また、中間の RBAC ロール（`viewer < operator < admin`）も指します。

**Orchestrator（オーケストレーター）** — アプリ単位の起動を処理するデーモン内部のサブシステムです（bootstrap ローダー、ts-compiler、file-watcher、dependency-resolver など）。
→ [オーケストレーター](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Power-of-two-choices ロードバランシングです。ランダムに 2 つのワーカーを選び、負荷の低い方へディスパッチします。準最適な負荷分散を実現します。

**PaaS** — Platform-as-a-Service です。Fly.io / Railway / Render などを指します。

**`@PostConstruct`** / **`@PreDestroy`** — メソッドに付与するライフサイクルデコレーターです。

**`@Process()`** — クラスを `titan-pm` ワーカープロセスとしてマークするデコレーターです。

**`@Public()`** — Netron 上でメソッドを公開するマーカー（core）、認証バイパス用マーカー（titan-auth）、ワーカー IPC マーカー（titan-pm）です。インポート元によって区別される、異なる効果を持つ 3 つのデコレーターです。

**Pillar（ピラー）** — スタックの最上位レイヤーを構成する柱（Titan、Netron、Prism、Lumen、Omnitron）です。

**`<PrismProvider>`** — Prism コンポーネントのルートプロバイダーです。MUI テーマやスナックバーなどをセットアップします。

## Q {#q}

**Query cache（クエリキャッシュ）** — QueryCache 上に構築された netron-react の React 対応キャッシュです。`useQuery` / `useMutation` を支えます。

## R {#r}

**RBAC** — ロールベースアクセス制御（Role-Based Access Control）です。viewer、operator、admin の 3 つの組み込みロールがあります。

**Reconciler（リコンサイラー）** — インフラストラクチャサブシステムのループ処理です。宣言されたサービスと実際のコンテナを比較し、作成 / 再作成 / 再起動 / 削除を行います。

**RLS** — 行レベルセキュリティ（Row-Level Security）です。Postgres の機能であり、`titan-database` の Kysera プラグインが SQL レイヤーでテナント分離を強制します。

**Route（ルート）** — RPC においては該当なし（URL ではなくサービスがメソッドを所有します）。Web アプリにおいては react-router-dom のパスを指します。

## S {#s}

**Sandbox（サンドボックス）** — コンテキストごとに分離された DI スコープです。マルチテナントのリクエスト処理に使用されます。

**Schema-aware form（スキーマ対応フォーム）** — Prism の `<SchemaProvider>` + `<Field>` パターンです。スキーマが入力タイプ、必須項目、制約を駆動します。

**Service（サービス）** — `@Service('name@version')` を付与したクラスです。`@Public()` メソッドを Netron 上に公開します。

**Service descriptor（サービスディスクリプタ）** — サービスのランタイムメタデータ（名前、バージョン、メソッド、スキーマ）です。`getServiceDescriptor` によって返されます。

**Session（セッション）** — ユーザー認証セッションです。`@omnitron-dev/titan-auth/preset/shared-session` を使用する Titan アプリでは、セッション ID は Redis の `omni:session:{sid}` に保存され、削除によって即座に失効できます。Omnitron Console やデーモンの人間向けセッションは PostgreSQL（`omnitron_sessions`）に保存されます。

**Stack（スタック）** — プロジェクト内の名前付き環境（dev / staging / prod）です。それぞれ独自のインフラオーバーライドを持つことができます。

**Stale-while-revalidate** — 古いデータを返しつつバックグラウンドで更新するキャッシュ戦略です。`titan-cache` ではこの名前のオプションが宣言されていますが、現在の実装では使用されていません。

## T {#t}

**TTL** — Time-to-live（生存期間）です。キャッシュエントリ、セッションレコード、ディスカバリーのハートビートに使用されます。

**`titan-X`** — 個別にインストール可能な公式ワークスペースパッケージです（例: `titan-auth`、`titan-cache`）。

**Topology（トポロジー）** — プロセス間サービスメッシュを制御する、プロセスごとの `expose` / `access` 宣言です。

**Transport（トランスポート）** — ワイヤフォーマットです。Netron は HTTP、WS、TCP、Unix の 4 種類に対応しています。

**Tutorial（チュートリアル）** — 6 ステップのウォークスルーです。
→ [チュートリアル](../tutorial)

## U {#u}

**Unix socket（Unix ソケット）** — ローカルの IPC メカニズムです。Omnitron デーモンのデフォルトの管理プレーン（`~/.omnitron/daemon.sock`）として使用されます。

**Uptime bar（稼働時間バー）** — Web アプリ上でノードごとに表示される、90 日間の緑・黄・赤の稼働状況ビジュアライゼーションです。

## V {#v}

**`@Validate({ input: schema })`** — メソッド本体の実行前に Zod スキーマを実行するデコレーターです。不正な入力は `Errors.validation` をスローします。

**Viewer（閲覧者）** — 最も権限が低い RBAC ロールです。読み取り専用（list / inspect / status / metrics / health / logs）の操作のみ可能です。

## W {#w}

**WAL** — Write-Ahead Log（先行書き込みログ）の略です。永続的なバッファリングのために `titan-telemetry-relay` で使用されます。

**Worker pool（ワーカープール）** — P2C ロードバランシングを備えたマルチインスタンスのプロセスグループで、`titan-pm` によって管理されます。

## Z {#z}

**Zod** — スキーマライブラリです。バリデーション、設定、コントラクト型全般で使用されます。`@omnitron-dev/titan/validation` から再エクスポートされます。

**Zero codegen（ゼロコード生成）** — このスタックの特徴的な特性であり、サーバーとクライアント間でコード生成を行わず、TypeScript コンパイラのみを信頼できる唯一の情報源（Single Source of Truth）とします。

## 関連項目 {#see-also}

- [パッケージリファレンス](./packages.md) — すべての npm パッケージ
- [アーキテクチャ](../foundations/architecture.md) — 各要素の役割と配置
- [比較](../comparison.md) — 他の選択肢との比較における用語の位置づけ

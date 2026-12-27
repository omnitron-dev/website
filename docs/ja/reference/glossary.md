---
sidebar_position: 2
id: "ja/reference/glossary"
slug: "/ja/docs/reference/glossary"
title: "用語集"
description: "スタック全体で使用されるすべての用語と相互参照です。"
locale: "ja"
canonicalId: "reference/glossary"
canonicalSha256: "b07822155016a4fc"
---

# 用語集 {#glossary}

スタック全体で使用される用語の一覧です。相互参照されており、各リンクから詳細なページへ移動できます。

## A {#a}

**Application** — `Application.create(module, options)` によって作成されるルートの Titan オブジェクトです。DI コンテナ、Netron トランスポート、およびライフサイクルフックを所有します。
→ [Application](../titan/application)

**`@Auth(opts)`** — ロールに基づいて RPC 呼び出しを制御する `titan-auth` のメソッドデコレーターです（例: `@Auth({roles: ['admin']})`）。
→ [認証デコレーター](../titan/modules/auth.mdx#decorators)

**`AuthenticationClient`** — ブラウザー側の認証状態マネージャーです（`@omnitron-dev/netron-browser/auth` から提供）。トークンの保存、自動リフレッシュ、タブ間の同期を行います。
→ [netron-browser 認証](../frontend/netron/auth.md)

**Autoscaler** — `titan-pm` に組み込まれているワーカープールのスケーラーです。CPU、キューの深さ、メモリに基づいて `instances` を調整します。
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — リトライ試行間の指数関数的遅延です。`computeBackoff()` が共有プリミティブとして用意されています。

**`BackendPool`** — マルチバックエンド RPC クライアントです。サービス名のパターンによって呼び出しを異なる Netron サーバーにルーティングします。
→ [マルチバックエンド](../frontend/netron/multi-backend.md)

**Block** — `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>` などの高レベルな Prism コンポジットです。
→ [Prism ブロック](../frontend/prism/blocks.md)

**Bootstrap** — `defineSystem({...})` をエクスポートするアプリごとのエントリーポイントです。オーケストレーターがこれをインポートして、アプリのプロセス構成（トポロジー）を把握します。
→ [設定](../omnitron/configuration.md)

## C {#c}

**Cache key** — `useQuery` で使用される `[service, method, args]` 形式のキャッシュキーです。引数は深い等価性（deep-equal）で比較されます。

**`@Cacheable`** — `titan-cache` でメソッドの戻り値をメモ化するためのデコレーターです。

**`cuid`** — 衝突耐性のある URL セーフな ID ジェネレーターです。
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — N 回連続で失敗すると遮断状態になり、クールダウン期間中は即座に失敗（fail-fast）します。その後、1 回のプローブでハーフオープン状態に移行します。
→ [ブラウザークライアント / Fluent HTTP インターフェース](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — 1 つのフォークプロセスがブートストラップ全体をエンドツーエンドで実行する、アプリごとの起動モードです。**module-worker mode** と対比されます。

**Cluster** — リーダー選出と状態レプリケーションを備えた Omnitron デーモンの集合です。**fleet**（リーダー選出なし）とは異なります。
→ [Cluster と Fleet](../omnitron/cluster.md)

**`cnf.fp`** — 短命なアクセストークンと長寿命なリフレッシュトークン ID を HMAC 経由で紐付ける JWT クレームです。リフレッシュチェーンがローテーションされた際、アクセストークンを即座に無効化します。

**Codegen** — サーバーとクライアント間の変換ステップです（例: OpenAPI → TS、protobuf → TS）。このスタックではコード生成を**一切使用しません**。

**Container** — プロバイダーを解決してキャッシュする DI レジストリです。Nexus プリミティブ上に構築されています。

**Container identity check** — アプリのモジュールがインポートする `Container` クラスが、デーモンのクラスと物理的に同一であることを起動時に検証するガード機構です。バージョンが異なる場合、原因不明の障害ではなく明示的なエラーを発生させます。

**Contextual injection** — 同じ DI トークンに対して、リクエストコンテキスト（マルチテナント、マルチ環境）ごとに異なるプロバイダーを選択する仕組みです。

**Contract** — TypeScript のサービスインターフェースであり、サーバーとクライアント間の契約となります。

## D {#d}

**Daemon** — 長時間稼働する Omnitron のスーパーバイザープロセスです。常に起動しており、他のすべての要素（CLI、Web アプリなど）は一時的な存在となります。
→ [Daemon](../omnitron/daemon.md)

**Decorator** — `@Service`、`@Public`、`@Inject` などの TypeScript メタデータ構文です。DI と Netron の文法を駆動します。
→ [デコレーターカタログ](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — `omnitron.config.ts` 内でエコシステム（アプリ、スタック、インフラ、監視設定）を宣言する関数です。

**`defineSystem(definition)`** — アプリごとの `bootstrap.ts` 内でプロセス構成（`IProcessEntry[]`）を宣言する関数です。

**DI** — 依存性の注入（Dependency Injection）です。コンストラクターまたは `@Inject(token)` で宣言された依存関係をコンテナが解決します。

**Discovery** — サービスディスカバリーのプリミティブ（`titan-discovery`）です。ハートビート機能を備えた Redis ベースのレジストリで、マルチポッド環境に対応しています。

**DLQ** — デッドレターキュー（Dead-letter queue）です。配信に失敗した通知は、手動で調査できるようにここに送られます。

**DTO** — Data Transfer Object の略で、RPC メソッドによって返される型定義されたデータ構造です。

## E {#e}

**Ecosystem** — トップレベルのプロジェクト設定（`omnitron.config.ts`）です。アプリ、スタック、監視、インフラストラクチャを定義します。

**Edge** — ユーザーの近くで短命なリクエストを処理するために設計されたランタイム（Cloudflare Workers、Deno Deploy など）です。Omnitron デーモンは Node.js 専用であるためサポートされていません。

**Event-bus** — サービス間でイベントを配信する仕組みです。`titan-events` はプロセス内バスを提供し、`titan-notifications` はプロセスをまたいだ永続的な配信機能を追加します。

## F {#f}

**Fan-out architecture** — 1 つの認証アプリと N 個の専門アプリが JWT と Redis セッションレジストリを共有する本番環境の構成パターンです。

**`@Field`** — Prism のスキーマ認識型フォームフィールドです。`<SchemaProvider>` から zod スキーマを読み取り、型、必須項目、制約を適用します。

**Fleet** — エイリアスで指定されるリモートデーモンの一覧（インベントリ）です。（リーダー選出機能を追加する）**cluster** とは区別されます。

**`forFeature(...)`** — `forRoot` の後に機能ごとの追加設定（リポジトリ、インジケーター、名前付きクライアントなど）を登録するモジュールファクトリです。

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** — トップレベルのモジュールファクトリです。同期設定と非同期設定にそれぞれ対応します。

**`forWorker(...)`** — （プロデューサーポッドではなく）ワーカーポッド向けの `titan-notifications` 固有のファクトリです。

## G {#g}

**Gateway** — Omnitron にバンドルされている OpenResty/Lua リバースプロキシです。スタックごとにプロビジョニングされ、Lua メンテナンスモードをサポートします。

**Glossary** — このページ（用語集）のことです。

## H {#h}

**Health probe** — サービスのステータスを返す Live/Ready チェックです。`titan-health` インジケーターによって動作します。

**Hook** — `IAppDefinition` や `IProcessEntry` 上で宣言されるライフサイクルコールバック（`beforeStart`、`afterStart`、`onHealthCheck` など）です。

## I {#i}

**Infrastructure subsystem** — Postgres、Redis、S3、カスタムコンテナ向けの Omnitron の宣言的プロビジョナーです。
→ [インフラストラクチャ](../omnitron/infrastructure.md)

**`@Inject(token)`** — パラメーターやプロパティに対して、トークンベースの解決を行うようマークする DI デコレーターです。

**`@Injectable()`** — クラスを DI でインスタンス化可能としてマークするクラスデコレーターです。

**`IProcessEntry`** — `defineSystem` におけるプロセスごとの仕様定義です。1 つのフォークプロセス（`instances > 1` の場合は N 個）になります。

## J {#j}

**JWKS** — JSON Web Key Set の略です。RS256 JWT の検証に使用される公開鍵セットで、URL を通じてローテーションされます。

**JWT** — JSON Web Token の略で、デフォルトの認証資格情報です。

## K {#k}

**Kb** — `omnitron kb mcp` を支えるナレッジベースフレームワークです。
→ [kb](../utilities/kb.md)

**Kysera** — `titan-database` に同梱されている Kysely とプラグイン群（RLS、論理削除、タイムスタンプ、監査ログなど）です。

## L {#l}

**L1 / L2 cache** — 2 階層のキャッシュです。L1 はプロセス内（LRU/LFU）、L2 は Redis 上（永続的）に配置されます。

**Leader election** — クラスターモード向けの簡略化された Raft バリアントです。選出タイムアウトは 5〜15 秒、ハートビートは 2 秒間隔です。

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy` の順で依存関係に従って実行されるライフサイクルです。

**Logger** — pino ベースの構造化ロガーで、組み込みモジュールとして提供されます。

**Lua maintenance flag** — Redis にあるゲートウェイレベルのトグルです。これを切り替えることで、再起動せずにメンテナンスページ付きの 503 レスポンスを返せます。

## M {#m}

**MCP** — Model Context Protocol の略で、AI エージェントがツールを検出して呼び出すための標準規格です。Omnitron の MCP サーバーは約 40 種類のツールを公開しています。
→ [MCP](../omnitron/mcp.md)

**MessagePack** — バイナリシリアライズ形式です。Netron のデフォルトのワイヤーフォーマットであり、Date、Map、Set、BigInt、Error をそのまま保持できます。
→ [msgpack](../utilities/msgpack.md)

**Middleware** — 呼び出しごとに差し込めるプラガブルなフックです。pre-request（リクエスト前）、post-response（レスポンス後）、error（エラー時）の 3 つのステージがあります。
→ [ミドルウェア](../frontend/netron/middleware.md)

**Module** — 構成の単位となる `@Module({...})` 付きのクラスです。providers、imports、exports を宣言します。

**Module-worker mode** — 各 `IProcessEntry` がそのプロセスのモジュールファイルのみをインポートする独立したフォークプロセスとして起動する、アプリごとの起動モードです。**classic mode** と対比されます。

## N {#n}

**Nexus** — Titan が使用するカスタム DI コンテナです。クラストークンベースであり、コンテキスト依存のインジェクションをサポートしています。

**Netron** — Titan の RPC プレーンです。同じ `@Service` を 4 種類のトランスポート上で利用できます。
→ [Netron](../titan/netron)

**Node** — Node.js プロセス、またはフリートノード（マシン）のいずれかを指します。文脈によって区別されます。

**`NodeInfo`** — Discovery におけるノードごとのメタデータ（ID、アドレス、サービス一覧、タイムスタンプ）です。

## O {#o}

**`OmnitronDaemon`** — デーモンの主要な RPC サービスです。start、stop、restart、scale、inspect など 26 個のメソッドを備えています。

**Operator** — CLI、コンソール、または MCP を介してプラットフォームを操作する人間またはエージェントです。また、中間の RBAC ロール（`viewer < operator < admin`）も指します。

**Orchestrator** — デーモン内部のサブシステムで、アプリごとの起動処理（ブートストラップローダー、ts-compiler、ファイルウォッチャー、依存関係リゾルバーなど）を担当します。
→ [Orchestrator](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Power-of-two-choices ロードバランシングです。ランダムに 2 つのワーカーを選び、負荷の低い方へディスパッチすることで、ほぼ最適な負荷分散を実現します。

**PaaS** — Platform-as-a-Service の略です（Fly.io、Railway、Render など）。

**`@PostConstruct`** / **`@PreDestroy`** — メソッドに付与するライフサイクルデコレーターです。

**`@Process()`** — クラスを `titan-pm` のワーカープロセスとしてマークするデコレーターです。

**`@Public()`** — メソッドを Netron 上に公開するもの（core）、認証バイパスをマークするもの（titan-auth）、ワーカー IPC をマークするもの（titan-pm）があります。それぞれ異なる効果を持つ 3 つのデコレーターであり、インポート元によって区別されます。

**Pillar** — スタックのトップレベル層（Titan、Netron、Prism、Omnitron）を指します。

**`<PrismProvider>`** — Prism コンポーネントのルートプロバイダーです。MUI テーマやスナックバーなどの設定を行います。

## Q {#q}

**Query cache** — QueryCache 上に構築された netron-react の React 対応キャッシュです。`useQuery` や `useMutation` を支えています。

## R {#r}

**RBAC** — ロールベースアクセス制御（Role-Based Access Control）です。viewer、operator、admin の 3 つの組み込みロールがあります。

**Reconciler** — インフラストラクチャサブシステムの制御ループです。宣言されたサービスと実際のコンテナを比較し、作成、再作成、再起動、削除を行います。

**RLS** — 行レベルセキュリティ（Row-Level Security）です。Postgres の機能であり、`titan-database` の Kysera プラグインが SQL レイヤーでテナント分離を強制します。

**Route** — RPC では存在しません（サービスは URL ではなくメソッドを持ちます）。Web アプリでは react-router-dom のパスを指します。

## S {#s}

**Sandbox** — コンテキストごとに分離された DI スコープです。マルチテナントのリクエスト処理に使用されます。

**Schema-aware form** — Prism の `<SchemaProvider>` と `<Field>` を組み合わせたパターンです。スキーマに基づいて入力タイプ、必須設定、制約が制御されます。

**Service** — `@Service('name@version')` が付与されたクラスです。`@Public()` メソッドを Netron 経由で公開します。

**Service descriptor** — サービスのランタイムメタデータ（名前、バージョン、メソッド、スキーマ）です。`getServiceDescriptor` によって返されます。

**Session** — ユーザー認証セッションです。ID は Redis の `omni:session:{sid}` に保存され、削除することで即座に失効させられます。

**Stack** — プロジェクト内の名前付き環境（dev / staging / prod）です。それぞれ独自のインフラオーバーライドを持つことができます。

**Stale-while-revalidate** — 古いデータを返しつつ、バックグラウンドで更新を行うキャッシュ戦略です。`titan-cache` ではこの名前のオプションが宣言されていますが、現在の実装では使用されていません。

## T {#t}

**TTL** — 有効期限（Time-to-live）です。キャッシュエントリ、セッションレコード、ディスカバリーのハートビートで使用されます。

**`titan-X`** — 個別にインストール可能な公式ワークスペースパッケージです（例: `titan-auth`、`titan-cache`）。

**Topology** — プロセス間サービスメッシュを制御するための、プロセスごとの `expose` / `access` 宣言です。

**Transport** — 通信方式（ワイヤーフォーマット）です。Netron は HTTP、WS、TCP、Unix の 4 種類に対応しています。

**Tutorial** — 6 ステップのチュートリアルです。
→ [チュートリアル](../tutorial)

## U {#u}

**Unix socket** — ローカルのプロセス間通信（IPC）メカニズムです。Omnitron デーモンのデフォルトの管理プレーン（`~/.omnitron/daemon.sock`）として使用されます。

**Uptime bar** — Web アプリ上でノードごとに表示される、90 日間の緑・黄・赤の稼働状況バーです。

## V {#v}

**`@Validate({ input: schema })`** — メソッド本体の実行前に zod スキーマによる検証を行うデコレーターです。不正な入力に対しては `Errors.validation` をスローします。

**Viewer** — 最下位の RBAC ロールです。list、inspect、status、metrics、health、logs などの読み取り専用操作のみが許可されます。

## W {#w}

**WAL** — Write-Ahead Log の略で、`titan-telemetry-relay` が永続的なバッファリングのために使用します。

**Worker pool** — P2C ロードバランシングを備えたマルチインスタンスのプロセスグループで、`titan-pm` によって管理されます。

## Z {#z}

**Zod** — スキーマライブラリです。バリデーション、設定、コントラクト型全体で使用されており、`@omnitron-dev/titan/validation` から再エクスポートされています。

**Zero codegen** — このスタックを特徴づける特性です。サーバーとクライアント間に生成コードが存在せず、TypeScript コンパイラのみを信頼できる唯一の情報源とします。

## 関連項目 {#see-also}

- [パッケージリファレンス](./packages.md) — すべての npm パッケージ
- [アーキテクチャ](../foundations/architecture.md) — 各要素の配置と役割
- [比較](../comparison.md) — 代替技術との文脈における用語解説

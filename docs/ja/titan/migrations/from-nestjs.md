---
sidebar_position: 2
id: "ja/titan/migrations/from-nestjs"
slug: "/ja/docs/titan/migrations/from-nestjs"
title: "NestJS からの移行"
description: "NestJS から Titan への概念ごとのマッピング。"
locale: "ja"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "eea3e8ea4c526f76"
---

# NestJS からの移行 {#from-nestjs}

NestJS と Titan は、デコレーター駆動かつコンテナ中心のアプローチを共有しているため、ほとんどの概念がそのまま対応します。本質的な違いは Titan が異なる設計判断を下した部分であり、フレームワークの意図に逆らわずに開発を進められるよう、このページではそれらの違いを明確に説明します。

## 概要 {#at-a-glance}

| NestJS                              | Titan                                              | 備考                                 |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | 同じ形式                             |
| `@Injectable()`                     | `@Injectable()`                                    | 同じ                                 |
| `@Controller()`                     | `@Service({ name, version })`                      | HTTP ルートではなく RPC コントラクト |
| `@Get()` / `@Post()` など           | `@Public()`                                        | トランスポート非依存の公開設定       |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | 同じ                                 |
| `@Optional()`                       | `@Optional()`                                      | 同じ                                 |
| `@Global()`                         | `@Global()` + DynamicModule 上の `global: true`    | 両方利用可能                         |
| `OnModuleInit`                      | `OnInit`（プロバイダー上の `onInit()`）            | 名称がわずかに異なる                 |
| `OnModuleDestroy`                   | `OnDestroy`（プロバイダー上の `onDestroy()` / `dispose()`） | 名称がわずかに異なる        |
| `OnApplicationBootstrap`            | `@Module` の `onStart(app)` / `app.onStart()`      | モジュール / アプリレベル（プロバイダーではない） |
| `OnApplicationShutdown`             | `@Module` の `onStop(app)` / `app.onStop()`        | モジュール / アプリレベル（プロバイダーではない） |
| `ModuleRef.get()`                   | `app.resolve(Token)` または `container.resolve(Token)` | 同じ考え方                       |
| `DynamicModule`                     | `DynamicModule`                                    | 同じ形式                             |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | 同じパターン                         |
| `HttpException` / `RpcException`    | `TitanError` およびそのサブクラス                  | 異なる階層構造                       |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule`（組み込み）                         | 類似、複数ソースのマージ             |
| `Logger`                            | `LoggerService`（pino ベースの組み込み機能）       | 6 段階のレベル（`trace`..`fatal` + `silent`） |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | 同じ `@Cron` / `@Interval` パターン  |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | ネイティブのマルチティア（L1/L2）    |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | 3 種類のアルゴリズム                 |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | 異なる機能分割               |
| ガード (`@UseGuards`)               | `@Auth(...)` または Netron 経由のミドルウェア      | 認証専用のインターフェース           |
| インターセプター                    | RPC ミドルウェア（呼び出しごと）+ DI ミドルウェア（解決ごと） | 2 つの明確に分かれたレイヤー |
| パイプ (`@UsePipes`)                | クラスレベルの `@Contract(...)`（自動 RPC 入力バリデーション）/ `ValidationMiddleware` を伴う `@Validate` | class-validator ではなく Zod スキーマ |
| フィルター (`@UseFilters`)          | エラークラス階層 + ミドルウェア                    | エラーはイベントではなく値           |

## 最大の違い — コントローラー対サービス {#the-biggest-delta--controllers-vs-services}

最も大きな意識の切り替えが必要な点は、NestJS のコントローラーが HTTP を前提としている（`@Get`、`@Post`、`@Param`、`@Body`）のに対し、Titan の `@Service` は**トランスポート非依存**であることです。同じサービスクラスに HTTP、WebSocket、TCP、Unix のいずれからでもアクセスでき、フレームワークはプロトコルに関係なく同じメソッド本体へディスパッチします。

```typescript
// NestJS
@Controller('users')
class UsersController {
  @Get(':id')
  async findById(@Param('id') id: string) { return this.repo.find(id); }

  @Post()
  async create(@Body() input: CreateUserDto) { return this.repo.create(input); }
}

// Titan — place @Contract above @Service for automatic Netron RPC input validation
const UsersContract = contract({ create: { input: CreateUserSchema } });

@Contract(UsersContract)
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { return this.repo.find(id); }

  @Public()
  async create(input: CreateUser) { return this.repo.create(input); }
}
```

URL やパラメーターのマッピングはもはやコントラクトの一部ではありません。クライアントは `users.findById('u_42')` を直接呼び出し、ワイヤーフォーマットの処理はフレームワークが担います。

→ コントラクトの仕様全体については、[Netron / サービス](../netron/services.md)を参照してください。

## ライフサイクルフック {#lifecycle-hooks}

| NestJS インターフェース        | Titan の同等機能                                       | 発火タイミング                          |
| ------------------------------ | ------------------------------------------------------ | --------------------------------------- |
| `OnModuleInit`                 | `OnInit`（`@Injectable` / `@Service` 上の `onInit()`） | インスタンス生成後、開始前              |
| `OnApplicationBootstrap`       | `@Module` の `onStart(app)` / `app.onStart()`          | プロバイダーの `onInit` 完了後          |
| `OnApplicationShutdown(sig)`   | `@Module` の `onStop(app)` / `app.onStop()`            | `app.stop()` 呼び出し時（逆順で実行）   |
| `OnModuleDestroy`              | `OnDestroy`（プロバイダー上の `onDestroy()` / `dispose()`） | DI コンテナの最終破棄フェーズ      |

Nexus DI が `onInit()` および `onDestroy()` / `dispose()` を呼び出すのは `@Injectable()` / `@Service()` プロバイダーに対してのみであることに注意してください。`onStart(app)` および `onStop(app)` は `@Module` クラスに配置するか、`app.onStart()` / `app.onStop()` コールバックを登録してください。モジュールの `onStop(app)` も `app.onStop(() => ...)` も `ShutdownReason` は受け取りません。シャットダウン理由が必要な場合は、`app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)` を購読してください。

→ [アプリケーション / ライフサイクル](../application/lifecycle.md)

## バリデーション — class-validator → Zod {#validation--class-validator--zod}

NestJS では一般的に `class-validator` と `class-transformer` が使用されます。

```typescript
// NestJS — DTO with decorators
class CreateUserDto {
  @IsEmail()      email: string;
  @MinLength(1)   @MaxLength(120) name: string;
}

@Post()
async create(@Body() input: CreateUserDto) { /* … */ }
```

Titan では Zod（`@omnitron-dev/titan/validation` から再エクスポート）を使用します。

```typescript
// Titan — schema-first
const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
});

const UsersContract = contract({
  create: { input: CreateUserSchema },
});

@Contract(UsersContract)          // automatic Netron RPC input validation (400 INVALID_ARGUMENT)
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) { /* … */ }
}
// For @Validate or output validation (422 ValidationError), wrap the service
// via `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` / `wrapService` / `wrapMethod`).
```

スキーマ**そのもの**が型となります。個別の DTO クラスも、大量のデコレーターも不要であり、`z.infer` によって正確なコンパイル時の型が得られます。

→ [バリデーション / コントラクト](../validation/contracts.md)

## エラー — 例外フィルター → 型付きエラー {#errors--exception-filters--typed-errors}

NestJS ではフィルターを使って例外を捕捉します。

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan ではエラーは値として扱われ、フレームワークがクラス情報を保ったままネットワーク経由でシリアライズします。

```typescript
// Titan
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

throw Errors.notFound('user', id);

// On the client:
try { await users.findById('missing'); }
catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) { /* handle */ }
}
```

フィルタークラスは不要です。エラークラス自体がワイヤーコントラクトになります。

→ [エラー](../errors/overview.md)

## DI スコープ {#di-scopes}

| NestJS スコープ    | Titan の同等機能（Nexus） |
| ------------------ | ------------------------ |
| `Scope.DEFAULT`    | `Scope.Singleton`        |
| `Scope.REQUEST`    | `Scope.Request`          |
| `Scope.TRANSIENT`  | `Scope.Transient`        |
| （該当なし）       | `Scope.Scoped`           |

さらに Titan には[コンテキスト注入](../di/contextual-injection.md)があり、1 つのトークンに対して複数のプロバイダーを定義し、リクエストコンテキストに応じて選択できます。これは Titan において NestJS のリクエストスコーププロバイダーに最も近い機能ですが、より幅広い用途（テナントごと、フィーチャーフラグごと、環境ごとなど）に対応しています。

## ガード / ミドルウェア {#guards--middleware}

NestJS の場合:

```typescript
@UseGuards(JwtAuthGuard)
@Get(':id')
async findById(@Param('id') id: string) { /* … */ }
```

Titan の場合:

```typescript
@Public()
@Auth({ roles: ['user'] })
async findById(id: string) { /* … */ }
```

あるいは RPC ミドルウェアをグローバルに登録することもできます。ミドルウェアは HTTP サーバーの `MiddlewarePipeline` に登録するプレーンな `(ctx, next)` 関数です（`netron.use()` は存在しません）。認証処理は HTTP サーバー側ですでに組み込まれており、残りの処理はアプリケーションのブートストラップ時に追加します。

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / ミドルウェア](../netron/middleware.md) および [Netron / 認証](../netron/authentication.md)

## モジュールヘルパー {#module-helpers}

NestJS にはテスト用に `Test.createTestingModule()` のようなヘルパーがあります。Titan では、`app.start()` の前に `app.register(token, def, { override: true })` を使用するか、テストモジュール、あるいは `@omnitron-dev/testing/titan` の `createTestModule` を使用して、モジュールによってすでに登録されているプロバイダーをオーバーライドします（`Application.create({ providers })` は `{ override: true }` なしでルートプロバイダーを追加するため、`modules` によってすでに登録済みのトークンに対しては `DuplicateRegistrationError` をスローすることに注意してください）。

```typescript
// NestJS
const module = await Test.createTestingModule({
  providers: [UsersService],
}).overrideProvider(Database).useClass(FakeDatabase).compile();

// Titan — register module, then override before start()
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(UsersModule);
app.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();
```

→ [テスト / DI オーバーライド](../testing/di-overrides.md)

## 推奨される移行手順 {#migration-order--recommended}

1. **ブートストラップ。** エントリーポイントを `Application.create` に移行し、既存のプロバイダーを `providers: [[TOKEN, { useValue: ... }]]` 経由でブリッジします。
2. **1 つのモジュールから開始。** 影響の小さい機能モジュールを選び、コントローラーを `@Service` に、DTO を Zod に、ガードを `@Auth` に変換します。
3. **ライフサイクル。** `OnModuleInit` などを `OnInit` にリネームします。
4. **エラー。** `HttpException` インスタンスを `Errors` 名前空間に置き換えます。
5. **設定 / ロギング。** `@nestjs/config` と `Logger` を削除します（組み込みの同等機能が自動的に読み込まれます）。
6. **モジュール単位で反復。** 一括置換（ビッグバン移行）を避け、ストラングラーフィグパターンで段階的に進めます。

## 移行によって得られるもの {#what-you-gain}

- **トランスポート非依存の RPC。** ハンドラーを重複させることなく、同じサービスを HTTP / WS / TCP / Unix 上で公開できます。
- **ネイティブの時系列メトリクス。** `prom-client` は不要で、組み込みのストレージバックエンドを備えています。
- **エンドツーエンドの型付きエラー。** エラーはステータスコードではなくクラスとして伝搬します。
- **オプショナルなモジュールパッケージ。** 選択したモジュールとその宣言された依存関係のみをインストールします。Titan コア自体にはロギング、バリデーション、およびトランスポートが含まれています。

## 異なる点（優劣ではなく設計上の違い） {#whats-different-not-better-or-worse-just-different}

- **バリデーションは class-validator ではなく Zod を採用。** デコレーターを多用した DTO クラスがコードベースに大量にある場合、書き換えには相応の作業量が必要になります。
- **`@Get('/path')` のセマンティクスは存在しない。** RPC ファーストの設計は、URL ルートではなくサービスメソッド単位で設計することを意味します。
- **`OnApplicationShutdown(signal)` → `@Module` の `onStop(app)` / `app.onStop(() => …)`（reason 引数は渡されず、`{ reason, details }` を取得するには `ApplicationEvent.ShutdownStart` を購読する）** — API がわずかに異なります。

## 関連項目 {#see-also}

- [概念 / 設計原則](../concepts/design-principles.md)
- [レシピ / API サービススタック](../recipes/api-service.md) — NestJS の標準的な REST API に相当する Titan での構成例

---
sidebar_position: 2
id: "ja/titan/migrations/from-nestjs"
slug: "/ja/docs/titan/migrations/from-nestjs"
title: "NestJS からの移行"
description: "NestJS から Titan への概念ごとのマッピングです。"
locale: "ja"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "9c73e0af4485ef47"
---

# NestJS からの移行 {#from-nestjs}

NestJS と Titan は、デコレーター駆動かつコンテナ中心という共通のアプローチをとっており、ほとんどの概念は直接対応します。本質的な違いは Titan が異なる設計判断を下した部分にあり、フレームワークの意図に逆らわずに移行できるよう、このページでそれらを明確に整理します。

## 一覧で見る対応関係 {#at-a-glance}

| NestJS | Titan | 備考 |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()` | `@Module()` | 同じ構造 |
| `@Injectable()` | `@Injectable()` | 同じ |
| `@Controller()` | `@Service({ name, version })` | HTTP ルートではなく RPC コントラクト |
| `@Get()` / `@Post()` など | `@Public()` | トランスポート非依存の公開指定 |
| `@Inject(TOKEN)` | `@Inject(TOKEN)` | 同じ |
| `@Optional()` | `@Optional()` | 同じ |
| `@Global()` | `@Global()` + DynamicModule 上の `global: true` | 両方利用可能 |
| `OnModuleInit` | `OnInit` | 名前がわずかに異なる |
| `OnModuleDestroy` | `OnDestroy` | 名前がわずかに異なる |
| `OnApplicationBootstrap` | `OnStart` | 名前がわずかに異なる |
| `OnApplicationShutdown` | `OnStop` | さらに終了処理用の `OnDestroy` あり |
| `ModuleRef.get()` | `app.resolve(Token)` または `container.resolve(Token)` | 同じ考え方 |
| `DynamicModule` | `DynamicModule` | 同じ構造 |
| `forRoot / forRootAsync` | `forRoot / forRootAsync` | 同じパターン |
| `HttpException` / `RpcException` | `TitanError` とそのサブクラス | 階層構造が異なる |
| `ConfigModule` (`@nestjs/config`) | `ConfigModule`（組み込み） | 類似、複数ソースのマージに対応 |
| `Logger` | `LoggerService`（pino ベースの組み込み実装） | 4 段階のレベル |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`) | 同じ `@Cron` / `@Interval` パターン |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`) | ネイティブなマルチティア（L1/L2） |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`) | 3 種類のアルゴリズム |
| `BullModule` / `BullMQModule` | `SchedulerModule`（cron） + `NotificationsModule`（rotif） | 責務分割が異なる |
| ガード（`@UseGuards`） | `@Auth(...)` または Netron 経由のミドルウェア | 認証に特化したサーフェス |
| インターセプター | RPC ミドルウェア（呼び出し単位） + DI ミドルウェア（解決単位） | 2 つの独立したレイヤー |
| パイプ（`@UsePipes`） | `@Validate({ input: schema })` / `@Contract(...)` | `class-validator` ではなく Zod スキーマ |
| フィルター（`@UseFilters`） | エラークラス階層 + ミドルウェア | エラーはイベントではなく値 |

## 最大の違い — コントローラー vs サービス {#the-biggest-delta--controllers-vs-services}

最も大きな意識の切り替えが必要な部分です。NestJS のコントローラーは HTTP を意識した設計（`@Get`、`@Post`、`@Param`、`@Body`）になっています。一方、Titan の `@Service` は**トランスポート非依存**です。同じサービスクラスに HTTP、WebSocket、TCP、Unix のいずれからでもアクセスでき、フレームワークは通信方式にかかわらず同じメソッド本体へディスパッチします。

```typescript
// NestJS
@Controller('users')
class UsersController {
  @Get(':id')
  async findById(@Param('id') id: string) { return this.repo.find(id); }

  @Post()
  async create(@Body() input: CreateUserDto) { return this.repo.create(input); }
}

// Titan
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { return this.repo.find(id); }

  @Public()
  @Validate({ input: CreateUserSchema })
  async create(input: CreateUser) { return this.repo.create(input); }
}
```

URL やパラメーターのマッピングはもはやコントラクトの一部ではありません。クライアントは `users.findById('u_42')` を直接呼び出し、ワイヤーフォーマットの扱いはフレームワークが担います。

→ コントラクトの仕様全体については [Netron / サービス](../netron/services.md) を参照してください。

## ライフサイクルフック {#lifecycle-hooks}

| NestJS インターフェース | Titan インターフェース | 発火タイミング |
| ---------------------------- | ----------------------- | --------------------------------------- |
| `OnModuleInit` | `OnInit` | インスタンス構築後、起動前 |
| `OnApplicationBootstrap` | `OnStart` | すべての `onInit` 完了後 |
| `OnApplicationShutdown(sig)` | `OnStop` | `app.stop()` 実行時（依存の逆順） |
| `OnModuleDestroy` | `OnDestroy` | 最終クリーンアップフェーズ |

既存のフックを上記の対応に沿って置き換えてください。`OnApplicationShutdown` の `signal` 引数は `ShutdownReason` に相当しますが、`OnStop` インターフェースのメソッド自体は引数を取りません。終了理由が必要な場合は、`app.onStop((reason, details) => …)` を通じてシャットダウンハンドラーを登録すると受け取ることができます。

→ [Application / ライフサイクル](../application/lifecycle.md)

## バリデーション — class-validator → Zod {#validation--class-validator--zod}

NestJS では一般的に `class-validator` + `class-transformer` を使用します。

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

@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) { /* … */ }
```

スキーマ**そのものが**型になります。別個の DTO クラスも大量のデコレーターも不要であり、`z.infer` によって正確なコンパイル時の型が得られます。

→ [Validation / コントラクト](../validation/contracts.md)

## エラー — 例外フィルター → 型付きエラー {#errors--exception-filters--typed-errors}

NestJS ではフィルターで例外を捕捉します。

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan ではエラーは値として扱われ、フレームワークがクラス情報を保ったままネットワーク越しにシリアライズします。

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

フィルタークラスは不要です。エラークラスそのものがワイヤーコントラクトになります。

→ [エラー](../errors/overview.md)

## DI スコープ {#di-scopes}

| NestJS スコープ | Titan での対応（Nexus） |
| ------------------ | ------------------------ |
| `Scope.DEFAULT` | `Scope.Singleton` |
| `Scope.REQUEST` | `Scope.Request` |
| `Scope.TRANSIENT` | `Scope.Transient` |
| （対応なし） | `Scope.Scoped` |

さらに Titan には[コンテキスト依存性注入（Contextual Injection）](../di/contextual-injection.md)があり、1 つのトークンに対して複数のプロバイダーを登録し、リクエストコンテキストごとに使い分けられます。これは NestJS のリクエストスコーププロバイダーに最も近い機能ですが、テナント単位、機能フラグ単位、環境単位など、より広い用途に対応できます。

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

あるいは RPC ミドルウェアをグローバルに登録することもできます。ミドルウェアは HTTP サーバーの `MiddlewarePipeline` に登録するプレーンな `(ctx, next)` 関数です（`netron.use()` は存在しません）。HTTP サーバーが認証の配線をあらかじめ行うため、アプリケーションのブートストラップでは残りの処理を追加します。

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / ミドルウェア](../netron/middleware.md) および [Netron / 認証](../netron/authentication.md)

## モジュールヘルパー {#module-helpers}

NestJS にはテスト用に `Test.createTestingModule()` などのヘルパーがあります。Titan ではプロバイダーを**最後に**登録することでオーバーライドします。`Application.create` に `providers` のタプル配列を渡すと、各エントリはモジュール自身のプロバイダーの後に配線されるため、同じトークンに対する最後の登録が優先されます。

```typescript
// NestJS
const module = await Test.createTestingModule({
  providers: [UsersService],
}).overrideProvider(Database).useClass(FakeDatabase).compile();

// Titan — providers are [token, providerDefinition] tuples
const app = await Application.create({
  modules:    [UsersModule],
  providers:  [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
```

→ [テスト / DI オーバーライド](../testing/di-overrides.md)

## 推奨される移行手順 {#migration-order--recommended}

1. **ブートストラップ。** エントリーポイントを `Application.create` に移し、既存のプロバイダーを `providers: [[TOKEN, { useValue: ... }]]` 経由でブリッジします。
2. **1 つのモジュールから開始。** 影響の小さい機能モジュールを選び、コントローラーを `@Service` へ、DTO を Zod へ、ガードを `@Auth` へ変換します。
3. **ライフサイクル。** `OnModuleInit` を `OnInit` にリネームするなど、ライフサイクルフックを置き換えます。
4. **エラー。** `HttpException` のインスタンスを `Errors` 名前空間のものに置き換えます。
5. **設定 / ロギング。** `@nestjs/config` と `Logger` を外します。組み込みの同等機能が自動的に読み込まれます。
6. **モジュール単位で反復。** 一括置換ではなく、ストラングラーフィグパターンで段階的に進めます。

## 得られるメリット {#what-you-gain}

- **トランスポート非依存の RPC。** ハンドラーを重複させることなく、同じサービスを HTTP / WS / TCP / Unix 上で提供できます。
- **ネイティブな時系列メトリクス。** `prom-client` は不要で、ストレージバックエンドも組み込まれています。
- **エンドツーエンドの型付きエラー。** エラーがステータスコードではなくクラスとして伝搬します。
- **オプショナルなモジュールパッケージ。** 必要なモジュールとその宣言済み依存関係だけをインストールできます。Titan コア自体にロギング、バリデーション、トランスポートが含まれています。

## 異なる点（優劣ではなく設計の違い） {#whats-different-not-better-or-worse-just-different}

- **バリデーションは `class-validator` ではなく Zod です。** コードベース全体にクラスデコレーター付きの DTO が大量にある場合、書き換えには相応の作業が発生します。
- **`@Get('/path')` のセマンティクスはありません。** RPC ファーストの設計では、URL ルートではなくサービスメソッド単位で考える必要があります。
- **`OnApplicationShutdown(signal)` → `OnStop`（引数なし）となり、`ShutdownReason` は `app.onStop((reason, details) => …)` で登録したハンドラーに渡されます。** API の形が少し異なります。

## 関連項目 {#see-also}

- [コンセプト / 設計原則](../concepts/design-principles.md)
- [レシピ / API サービススタック](../recipes/api-service.md) — 典型的な NestJS REST API に相当する Titan での構成例

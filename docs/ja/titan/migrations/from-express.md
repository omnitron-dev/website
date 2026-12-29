---
sidebar_position: 3
id: "ja/titan/migrations/from-express"
slug: "/ja/docs/titan/migrations/from-express"
title: "Express からの移行"
description: "素の Node Express サービスを Titan へ移行する方法を解説します。"
locale: "ja"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "324429efd3ca29f4"
---

# Express からの移行 {#from-express}

Express サービスは、一定の決まった構成になりがちです。アプリオブジェクト、一連のミドルウェア、1〜2 個のルーターファイル、`process.env` を介した場当たり的なプロセスレベルの設定、そして可観測性のための `console.log` などです。これら自体は決して誤りではありませんが、Titan はこうした手動の配線を、規約に基づいたコンテナへと置き換えます。

このページの目的は、なぜフレームワークが優れているかを説くことではありません。Express で書いていたコードと、それに対応する Titan での実装との間の**最小限の具体的な対応関係**を示し、そのトレードオフに見合う価値があるかを判断していただくことにあります。

## 概要比較 {#at-a-glance}

| Express                              | Titan                                                |
| ------------------------------------ | ---------------------------------------------------- |
| `express()` アプリ                   | `Application.create({ modules: [...] })`             |
| `app.use(mw)` ミドルウェア           | HTTP `MiddlewarePipeline` を介した Netron RPC ミドルウェア |
| `app.get('/path', handler)`          | `@Public()` を付与した `@Service` メソッド           |
| `req.body` / `req.query` / `req.params` | 通常のメソッド引数                                |
| `req.headers`                        | RPC `ExecutionContext`（認証、トレーシング）         |
| `process.env`                        | `ConfigModule.forRoot({ schema, sources })`          |
| `console.log` / `winston` / `pino`   | 組み込みの `LoggerService`（内部は pino）            |
| `helmet` / `cors` / `compression`    | トランスポートレベルのオプションまたはメソッド単位のミドルウェア |
| `joi` / `ajv` / `class-validator`    | Zod スキーマ + `@Validate({ input: schema })`        |
| `error-handler` ミドルウェア         | `TitanError` サブクラス（自動シリアライズ）          |
| `node-cron`                          | `titan-scheduler` `@Cron(...)` デコレーター          |
| `prom-client`                        | `titan-metrics` のカウンター / ゲージ / ヒストグラム |
| `winston-loki` / ファイルローテーション | ロガートランスポート（宣言的に設定）                |
| `bull` / `bullmq` キュー             | `titan-notifications`（rotif）または `titan-scheduler` |
| 手動での `redis` 接続                | `titan-redis`（クラスター、Sentinel、名前付きインスタンス） |
| 手動でのグレースフルシャットダウンハンドラー | 組み込みのライフサイクル（プロバイダーの `OnDestroy`、`@Module` の `onStop` / `app.onStop`） |

## 具体的な比較例 {#a-side-by-side-concrete-example}

ユーザーを作成する小さな REST エンドポイントがあるとします。

```typescript
// Express — index.ts
import express from 'express';
import { z } from 'zod';

const app = express();
app.use(express.json());

const CreateUserSchema = z.object({ email: z.string().email() });

app.post('/users', async (req, res, next) => {
  try {
    const input = CreateUserSchema.parse(req.body);
    const user  = await repo.create(input);
    res.status(201).json(user);
  } catch (e) {
    next(e);
  }
});

app.use((err, _req, res, _next) => {
  if (err.name === 'ZodError') return res.status(400).json({ error: err.errors });
  console.error(err);
  res.status(500).json({ error: 'internal' });
});

app.listen(3000);
```

```typescript
// Titan — equivalent
import { Application, Module, Service, Injectable, Inject }
  from '@omnitron-dev/titan';
import { Public, Validate } from '@omnitron-dev/titan/decorators';
import { z } from '@omnitron-dev/titan/validation';

const CreateUserSchema = z.object({ email: z.string().email() });
type  CreateUser       = z.infer<typeof CreateUserSchema>;

@Injectable()
class UserRepo { /* ... */ }

@Service('users@1.0.0')
class UsersService {
  constructor(private readonly repo: UserRepo) {}

  @Public()
  @Validate({ input: CreateUserSchema })
  async create(input: CreateUser) {
    return this.repo.create(input);
  }
}

@Module({ providers: [UserRepo, UsersService] })
class UsersModule {}

const app = await Application.create({ modules: [UsersModule] });
await app.start();
```

自分で書く必要がなくなるものは次のとおりです。

- **ボディのパース:** トランスポート層が型付きの引数を渡してくれます。
- **ハンドラーごとの try/catch:** 型付きエラーをスローすれば、フレームワークがネットワーク送信向けにシリアライズします。
- **ステータスコードのマッピング:** `Errors.notFound(...)` や `Errors.validation(...)` がそれぞれに対応する HTTP ステータスコードを保持しています。
- **リッスン / ポート管理:** Netron トランスポート上で宣言的に設定します。

## ミドルウェアの対応関係 {#mapping-middleware}

### 認証 {#authentication}

```typescript
// Express
app.use((req, res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer\s+/, '');
  if (!token) return res.status(401).end();
  req.user = verifyJwt(token);
  next();
});
```

```typescript
// Titan — use titan-auth
import { TitanAuthModule } from '@omnitron-dev/titan-auth';
import { Public, Auth } from '@omnitron-dev/titan/decorators';

@Module({
  imports: [TitanAuthModule.forRoot({ jwtSecret: env.JWT_SECRET })],
})
class AppModule {}

// In your service — @Auth declares the requirement; the verified
// AuthContext is carried on the RPC ExecutionContext, not a parameter.
@Service('users@1.0.0')
class UsersService {
  @Public()
  @Auth({ roles: ['user'] })
  async me() { /* … */ }
}
```

### CORS / Helmet / Compression {#cors--helmet--compression}

これらはサービスではなく HTTP **トランスポート**に属します。Netron HTTP トランスポートで直接設定してください。

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', {
  name: 'api-http',
  options: {
    port: 3000,
    cors: { origin: 'https://example.com' },
    // compression, helmet-style headers, etc.
  },
});
```

### リクエストのロギング {#logging-requests}

Express の場合:

```typescript
app.use(morgan('combined'));
```

Titan の場合: 組み込みロガーを有効にし、HTTP サーバーの `MiddlewarePipeline` にリクエストロギング用ミドルウェア関数を登録します。

```typescript
LoggerModule.forRoot({ level: 'info' });

// A middleware is a plain (ctx, next) function, registered on the
// pipeline — there is no netron.use().
const requestLogging: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  await next();
  logger.info({ method: ctx.methodName, ms: performance.now() - t0 });
};
pipeline.use(requestLogging);
```

→ ミドルウェアの完全な仕様については、[Netron / ミドルウェア](../netron/middleware.md)を参照してください。

## 設定 {#configuration}

場当たり的な `process.env` の読み取りを、検証済みのスキーマに置き換えます。型安全性と信頼できる唯一の情報源（Single Source of Truth）を得られます。

```typescript
// Express — typical
const PORT      = parseInt(process.env.PORT ?? '3000', 10);
const REDIS_URL = process.env.REDIS_URL ?? 'redis://localhost:6379';
```

```typescript
// Titan
import { ConfigModule } from '@omnitron-dev/titan/module/config';
import { z } from 'zod';

const AppConfigSchema = z.object({
  port:     z.coerce.number().default(3000),
  redisUrl: z.string().url(),
});

ConfigModule.forRoot({
  schema:            AppConfigSchema,
  validateOnStartup: true,
  sources:           [{ type: 'env', prefix: 'APP_' }],
});
```

→ [`ConfigModule`](../modules/config.mdx)

## ロギング {#logging}

`console.log` や `winston` は不要になります。

```typescript
// Express
console.log(`[${new Date().toISOString()}] user created`, { id });
```

```typescript
// Titan — LoggerModule registers LOGGER_TOKEN and LOGGER_SERVICE_TOKEN (not the LoggerService class)
import { Inject, Injectable } from '@omnitron-dev/titan';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';

@Injectable()
class UsersService {
  constructor(@Inject(LOGGER_TOKEN) private readonly logger: ILogger) {}
  async create(input) {
    const user = await this.repo.create(input);
    this.logger.info({ id: user.id }, 'user created');
    return user;
  }
}
```

→ [`LoggerModule`](../modules/logger.mdx)

## グレースフルシャットダウン {#graceful-shutdown}

Express では手動での `SIGTERM` / `SIGINT` ハンドラーと `server.close()` の調整が必要です。Titan はこれらを自動的に処理します。

```typescript
// Express
const server = app.listen(3000);
process.on('SIGTERM', () => server.close(() => process.exit(0)));
```

```typescript
// Titan — providers implement OnDestroy (`onDestroy()`), while @Module classes and app.onStop() handle stop hooks
@Injectable()
class FlushBuffersOnShutdown implements OnDestroy {
  async onDestroy() { await this.bufferedWriter.flush(); }
}
```

`Application` がシグナルハンドラーを登録し、`app.onStop()` とモジュールの `onStop` フックを実行し、`onDestroy()` によってプロバイダーを破棄して、クリーンに終了します。

→ [Application / シャットダウン](../application/shutdown.md)

## バックグラウンド処理（cron、キュー） {#background-work-cron-queues}

| Express 構成                             | Titan での対応機能                         |
| ---------------------------------------- | ------------------------------------------ |
| `node-cron` + 手動ハンドラー             | `titan-scheduler` `@Cron('0 * * * *')`     |
| `bullmq` キュー + ワーカープロセス       | `titan-notifications` rotif バックボーン   |
| 手動の setInterval                       | `@Interval(60_000)`                        |
| `setTimeout` + 状態管理                  | `@Timeout(5_000)`                          |

→ [`SchedulerModule`](../modules/scheduler.mdx)
および [`NotificationsModule`](../modules/notifications.mdx) を参照してください。

## 推奨される移行手順 {#migration-order--recommended}

1. **ブートストラップ:** `express()` アプリを、`Application` シェルの内側で並行して動作するようにラップし、エンドポイントを段階的に移行します。
2. **設定とロガー:** `process.env` の読み取りと `console.log` の呼び出しを置き換えます。型安全性と構造化ログというメリットがすぐに得られます。
3. **1 つのエンドポイント:** リスクの低いエンドポイントを 1 つ選び、`@Public()` を付与した `@Service` に変換します。必要に応じて、前面に薄い Express プロキシを配置します。
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **横断的関心事:** ミドルウェア（認証、レート制限、メトリクス）を 1 つずつ Titan モジュールに置き換えます。
5. **バックグラウンド処理:** cron やキューを scheduler / notifications モジュールへ移行します。
6. **切り離し:** すべてのエンドポイントの変換が完了したら、Express プロキシを削除し、Netron HTTP トランスポートを直接使用します。

## 得られるメリット {#what-you-gain}

- **バリデーション、エラー処理、ロギング、メトリクスがファーストクラス機能として備わる:** 後付けではありません。
- **トランスポートの柔軟性:** ハンドラーを書き換えることなく、同じサービスを HTTP、WS、TCP、Unix ソケット上で動作させられます。
- **本格的な DI:** テストが容易になり、関心の分離が明確になり、マルチテナントシナリオ向けのコンテキスト単位のオーバーライドが可能になります。
- **運用性:** 組み込みのグレースフルシャットダウン、ヘルスプローブ、メトリクスエンドポイント、追跡可能な ID を備えています。

## トレードオフ（失うもの） {#what-you-give-up}

- **「1 ファイル、1 アプリ」の手軽さ:** Titan アプリケーションは構造化されています。Express で 200 行未満の小さなサービスであれば、記述性向上の恩恵は限定的です。
- **リクエスト / レスポンスサイクルの直接制御:** 必要になる場面はめったにありませんが、どうしても必要な場合（例: マルチパートアップロードをバイト単位でストリーミングする等）は、トランスポートレベルの回避策を使うことになります。
- **デコレーターを多用するコードスタイル:** チームがデコレーターを好まない場合、Titan は重厚に感じられることがあります。

## 関連項目 {#see-also}

- [レシピ / Webhook レシーバー](../recipes/webhook-receiver.md) — 小規模な Express サービスに最も近い直接的な実装例
- [コンセプト / メンタルモデル](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — `prom-client` から移行するサービス向けのカウンター、ゲージ、ヒストグラム

---
sidebar_position: 2
id: "ja/getting-started/quickstart"
slug: "/ja/docs/getting-started/quickstart"
title: "クイックスタート"
description: "Titan サービスをコンパイルし、HTTP トランスポートをバインドして、型付きクライアントから呼び出します。"
locale: "ja"
canonicalId: "getting-started/quickstart"
canonicalSha256: "decaeef9b71bf4f5"
---

# 最初のサービス {#your-first-service}

手元のマシンで 2 つの Node プロセスを実行します。1 つは `127.0.0.1:3000` でリッスンします。
もう 1 つは `signals.read()` を呼び出し、`{ status: 'online' }` を出力します。

**Node.js 22+**、npm、および 2 つのターミナルが必要です。[レジストリはパブリック読み取りを許可しています](./package-registry.md#access)。
この例はデータベース、Docker、またはスーパーバイザーなしで動作します。

## 呼び出しの仕組み {#inside-the-call}

クライアントは `/netron/invoke` に `POST` を送信します。以下の呼び出しはどちらも同じサーバーに到達しました。
バージョンを切り替えて、SDK 0.4.40 で記録された応答を比較してみてください。このページからご自身のマシンへリクエストが送信されることはありません。

<RequestTrace hydrate="visible" locale="ja" />

`signals@1.0.0` の場合、サーバーは HTTP 200 を返し、クライアントは `{ status: 'online' }` に解決されます。
代わりに `signals@2.0.0` を要求すると、サーバーは HTTP 404 を返します。メソッド名はどちらの呼び出しでも有効です。
リクエストがメソッドに到達するかどうかは、サービスのバージョンによって決まります。

## 1. プロジェクトを作成する {#1-create-the-project}

```bash
mkdir signal-service
cd signal-service
npm init -y
npm pkg set type=module
npm config set registry=https://registry.omnitron.dev/ --location=project
npm install --save-exact @omnitron-dev/titan@0.4.40 @omnitron-dev/netron-browser@0.4.40
npm install -D --save-exact @typescript/typescript6@6.0.2 @types/node@26.6.6
mkdir src
```

`package-lock.json` とプロジェクトのレジストリ URL は一緒に保持してください。既存のワークスペースの場合は、
[スコープルーティング](./package-registry.md#project)を確認してください。プロジェクトルートに `tsconfig.json` を作成します。

```json title="tsconfig.json"
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "rootDir": "src",
    "outDir": "dist",
    "strict": true,
    "skipLibCheck": true,
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true,
    "useDefineForClassFields": false
  },
  "include": ["src/**/*.ts"]
}
```

固定されたコンパイラは `tsc6` を提供し、Titan が使用するデコレーターメタデータを出力します。
Node 組み込みの TypeScript 型ストリッピングでは、これらのデコレーターはコンパイルされません。

## 2. サービスを宣言する {#2-declare-the-service}

```typescript title="src/signals.service.ts"
import { Service, Public } from '@omnitron-dev/titan/decorators';

@Service('signals@1.0.0')
export class SignalsService {
  @Public()
  async read(): Promise<{ status: string }> {
    return { status: 'online' };
  }
}
```

`@Service` はサービスに通信上の識別子を与えます。`@Public()` はメソッドを RPC 呼び出し元に公開します。
この例には認証がなく、引数も受け取りません。ローカルマシン上で実行することを想定しています。

## 3. モジュールとトランスポートを登録する {#3-register-the-module-and-transport}

```typescript title="src/main.ts"
import { Application, Module } from '@omnitron-dev/titan';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { SignalsService } from './signals.service.js';

@Module({ providers: [SignalsService] })
class AppModule {}

const app = await Application.create(AppModule);
const netron = app.netron;
if (!netron) throw new Error('Netron is unavailable');

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', {
  name: 'api',
  options: { host: '127.0.0.1', port: 3000 },
});

await app.start();
console.log('Signals service ready at http://127.0.0.1:3000');
```

トランスポートは `app.start()` の**前**に登録してください。登録によってサーバー設定が保存され、
起動時にリスナーが開かれてサービスインスタンスが公開されます。アプリケーションはデフォルトでグレースフルシャットダウンハンドラーをインストールします。

コンパイルして実行します：

```bash
npm exec -- tsc6
node dist/main.js
```

このターミナルは実行したままにしてください。起動が完了すると準備完了メッセージが表示されます。
終了するときは Ctrl+C でプロセスを停止してください。

## 4. 型付きの呼び出しを実行する {#4-make-a-typed-call}

```typescript title="src/client.ts"
import { createClient } from '@omnitron-dev/netron-browser';
import type { SignalsService } from './signals.service.js';

const client = createClient({ url: 'http://127.0.0.1:3000', transport: 'http' });
try {
  await client.connect();
  const signals = client.service<SignalsService>('signals@1.0.0');
  console.log(await signals.read());
} finally {
  await client.disconnect();
}
```

同じプロジェクトディレクトリから、2 つ目のターミナルで次を実行します：

```bash
npm exec -- tsc6
node dist/client.js
```

期待される出力：

```text
{ status: 'online' }
```

クライアントがインポートするのはサービスの**型**のみです。バックエンドの実装はサーバー側にとどまります。

404 を再現するには、クライアントの文字列だけを `signals@2.0.0` に変更し、
再度コンパイルしてクライアントを実行してください。サーバーは起動したままになります。
元のバージョンに戻してクライアントを再実行し、復旧を確認してください。最初のターミナルのサーバーは Ctrl+C で停止します。

## 失敗した場合 {#if-it-fails}

| 症状 | 確認事項 |
| --- | --- |
| パッケージアクセスが拒否される | [レジストリ URL とスコープルールを確認](./package-registry.md#troubleshooting)してから再試行してください。 |
| `EADDRINUSE` | 別のプロセスがポート 3000 を使用しています。両方のファイルで空いているポートを選択してください。 |
| 接続が拒否される（Connection refused） | 先にサーバーを起動し、準備完了メッセージを確認してください。 |
| サービスが見つからない（Service not found） | `signals@1.0.0` と完全に一致させ、クラスをプロバイダーとして登録してください。 |
| デコレーターのコンパイルエラー | 上記の設定を使用し、`tsc6` でコンパイルしてください。 |
| `Netron is unavailable` | この例では Titan のコアモジュールを有効にしたままにしてください。 |

## サービスを拡張する {#extend-the-service}

信頼できない入力を受け入れる前に[バリデーション](../titan/validation/overview.md)を追加し、
保護されたメソッドを公開する前に[認証](../titan/netron/authentication.md)を追加してください。型だけではどちらの境界も強制されません。

続けて[アプリケーションライフサイクル](../titan/application/index.md)、
[トランスポートリファレンス](../titan/netron/transports.md)、または
[React バインディング](../frontend/netron/react.md)を参照してください。

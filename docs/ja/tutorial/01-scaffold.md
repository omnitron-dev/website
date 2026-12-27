---
sidebar_position: 2
id: "ja/tutorial/scaffold"
slug: "/ja/docs/tutorial/scaffold"
title: "1. スキャフォールド"
description: "空のフォルダから動作するモノレポ、そして「hello world」を返す Titan アプリを構築します。"
locale: "ja"
canonicalId: "tutorial/scaffold"
canonicalSha256: "5fe265de179bdd4d"
---

# ステップ 1 — スキャフォールド {#step-1-scaffold}

開始する前に、[パッケージへのアクセス権を確認](../getting-started/package-registry.md#access)してください。また、以下で作成するワークスペースファイルに[レジストリマッピング](../getting-started/package-registry.md#pnpm)を含めてください。

このステップを終えると、空のフォルダが「hello」と応答する 1 つの Titan アプリを含む pnpm ワークスペースになります。

## モノレポの作成 {#create-the-monorepo}

```bash
mkdir my-platform && cd my-platform
git init
echo "node_modules/" > .gitignore
echo "dist/" >> .gitignore
echo ".env" >> .gitignore
```

pnpm ワークスペースを初期化します:

```bash
pnpm init
```

生成された `package.json` を編集します:

```json
{
  "name":    "my-platform",
  "packageManager": "pnpm@12.31.0",
  "private": true,
  "type":    "module",
  "scripts": {
    "dev":      "pnpm -F api dev",
    "build":    "pnpm -r build",
    "test":     "pnpm -r test"
  },
  "engines": { "node": ">=22.18.0" }
}
```

`pnpm-workspace.yaml` を作成します:

```yaml
packages:
  - 'apps/*'
  - 'packages/*'
registries:
  https://registry.omnitron.dev/:
    scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]
```

ルートの `tsconfig.json` を作成します:

```json
{
  "compilerOptions": {
    "target":                       "ES2022",
    "module":                       "ESNext",
    "moduleResolution":             "bundler",
    "strict":                       true,
    "esModuleInterop":              true,
    "skipLibCheck":                 true,
    "isolatedModules":              true,
    "experimentalDecorators":       true,
    "emitDecoratorMetadata":        true,
    "useDefineForClassFields":      false,
    "lib":                          ["ES2022"],
    "types":                        ["node"],
    "resolveJsonModule":            true,
    "allowImportingTsExtensions":   false
  }
}
```

Titan ではデコレータ関連のフラグが必須です。

## 最初のアプリの作成 {#create-the-first-app}

```bash
mkdir -p apps/api/src
cd apps/api
```

`apps/api/package.json`:

```json
{
  "name":    "api",
  "private": true,
  "type":    "module",
  "main":    "dist/main.js",
  "scripts": {
    "dev":   "pnpm build && node --watch dist/main.js",
    "build": "tsc6 -p tsconfig.json",
    "start": "node dist/main.js"
  },
  "dependencies": {
    "@omnitron-dev/titan": "0.4.41"
  },
  "devDependencies": {
    "@types/node": "26.6.6",
    "@typescript/typescript6": "6.0.2"
  }
}
```

`apps/api/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.json",
  "compilerOptions": {
    "outDir":  "./dist",
    "rootDir": "./src"
  },
  "include": ["src/**/*.ts"]
}
```

## 最初の Titan アプリ {#the-first-titan-app}

`apps/api/src/main.ts`:

```typescript
import { Application, Module, Service } from '@omnitron-dev/titan';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { Public } from '@omnitron-dev/titan/decorators';

// 1. A trivial service.
@Service('greetings@1.0.0')
class GreetingsService {
  @Public()
  async hello(name: string): Promise<string> {
    return `Hello, ${name}!`;
  }
}

// 2. Wire it in a module.
@Module({ providers: [GreetingsService] })
class AppModule {}

// 3. Boot.
const app = await Application.create(AppModule);
if (!app.netron) throw new Error('Netron is unavailable');
app.netron.registerTransport('http', () => new HttpTransport());
app.netron.registerTransportServer('http', {
  name: 'api',
  options: { port: 3001, host: '127.0.0.1' },
});
await app.start();
console.log('api ready on http://127.0.0.1:3001');

// Application installs graceful shutdown handlers by default.
```

インストールと実行:

```bash
cd ../..
pnpm install
pnpm dev
```

次のように出力されるはずです:

```
api ready on http://127.0.0.1:3001
```

開発コマンドは、Node を起動する前にデコレータをメタデータ付きでコンパイルします。別のターミナルで `pnpm -F api exec tsc6 --watch` を実行すると変更時に再コンパイルされ、出力された JavaScript が変わると Node が再起動します。

## 動作確認 {#verify}

別のターミナルを開き、ワークスペースのルートから次を実行します:

```bash
pnpm add -wD --save-exact @omnitron-dev/netron-browser@0.4.41
node --input-type=module <<'JS'
import { createClient } from '@omnitron-dev/netron-browser';
const client = createClient({ url: 'http://127.0.0.1:3001' });
try {
  await client.connect();
  console.log(await client.invoke('greetings@1.0.0', 'hello', ['World']));
} finally {
  await client.disconnect();
}
JS
```

出力:

```text
Hello, World!
```

サービスのシグネチャがそのまま反映されています。サーバーの `hello(name: string): Promise<string>` は、`:3001` に到達できる場所であればどこからでも呼び出せます。

## 内部で起きたこと {#what-just-happened}

起動シーケンスには、4 つの明確な責務があります:

| 記述したコード | 実行された処理 |
| --------- | ----------------- |
| `@Service('greetings@1.0.0')` | クラスを `greetings@1.0.0` で識別される Netron RPC サービスとして登録 |
| `@Public()` | メソッドをネットワーク上に公開（デフォルト: 匿名アクセス許可） |
| `@Module({providers: [...]})` | クラスを DI コンテナに登録 |
| `Application.create` → トランスポート登録 → `app.start()` | モジュールグラフを作成し、ライフサイクルフックを開始して登録済みリスナーを開く |

この構成により以下が提供されます:
- 明示的なサービス ID を持つ RPC
- [記録された呼び出し](../getting-started/quickstart.md#inside-the-call)のような JSON ペイロードを用いた HTTP リクエスト
- ✓ DI コンテナ
- ✓ ライフサイクル管理
- ✓ グレースフルシャットダウンの配線

## コミット {#commit}

```bash
git add .
git commit -m "step 1: scaffold pnpm workspace + first Titan app"
```

## トラブルシューティング {#troubleshooting}

| 症状 | 対処法 |
| ------- | --- |
| `Cannot use import statement outside a module` | `apps/api/package.json` に `"type": "module"` があるか確認してください |
| `Decorators are not valid here` | `tsconfig.json` の `experimentalDecorators` と `emitDecoratorMetadata` を確認してください |
| `EADDRINUSE :::3001` | 別のプロセスが 3001 番ポートを使用中です。サーバーとクライアントで空いているポートを選択してください |
| `@Service` に関する TypeScript エラー | `pnpm install` を再実行し、`@omnitron-dev/titan` が解決されているか確認してください |

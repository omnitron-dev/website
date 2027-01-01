---
id: "ja/titan/modules/storage"
slug: "/ja/docs/titan/modules/storage"
title: "titan-storage モジュール"
description: "単一のストリーミングアダプター契約で統合された、ローカルおよび S3 オブジェクトストレージです。"
locale: "ja"
canonicalId: "titan/modules/storage"
canonicalSha256: "882ffdfa6da728d1"
---

# titan-storage モジュール {#titan-storage}

`@omnitron-dev/titan-storage` は、`StorageAdapter`、`LocalAdapter`、`S3Adapter`、`StorageModule`、および `STORAGE_ADAPTER` インジェクショントークンを提供します。このパッケージはオブジェクトのバイトデータとアダプターのライフサイクルを担当します。アカウントレコード、認可、テナント、クォータ、共有リンク、およびアプリケーションメタデータは、引き続きアプリケーションコード側の責務となります。

```ts
import { Module, Inject, Injectable } from '@omnitron-dev/titan';
import {
  StorageModule,
  STORAGE_ADAPTER,
  type StorageAdapter,
} from '@omnitron-dev/titan-storage';

@Injectable()
class ReportsStore {
  constructor(@Inject(STORAGE_ADAPTER) private readonly storage: StorageAdapter) {}

  async save(key: string, body: Buffer) {
    return this.storage.put(key, body, { contentType: 'application/pdf' });
  }
}

@Module({
  imports: [StorageModule.forRoot({ backend: 'local' })],
  providers: [ReportsStore],
  exports: [ReportsStore],
})
export class ReportsModule {}
```

このモジュールは `StorageModule.forRoot({ backend: 's3' | 'local' })`（`forRootAsync` や `isGlobal` オプションはありません）を提供し、Titan の設定およびロガーの依存関係を使用して、選択された 1 つのアダプターを登録します。現在、パッケージには S3 SDK の依存関係が含まれています。ローカルバックエンドを選択すると S3 クライアントの初期化は回避されますが、インストールからそれらのパッケージが除外されるわけではありません。どちらのアダプターも同じサーバーサイドのストリーミングインターフェースを実装しており、これはブラウザ向けのアップロードクライアントではありません。

## 設定とライフサイクル {#configuration-and-lifecycle}

| バックエンド | 設定 |
| --- | --- |
| Local | `storage.local.basePath`（デフォルトは `./data/storage`） |
| S3 | `storage.s3`: `bucket`、`accessKeyId`、`secretAccessKey`、およびオプションの `endpoint`、`region`（`'us-east-1'`）、`forcePathStyle`（`true`）、`maxSockets`（`200`）、`connectionTimeout`（`5000`）、`socketTimeout`（`30000`） |

`storage.s3` が指定されていない場合、S3 は環境変数から `S3_ENDPOINT`、`S3_ACCESS_KEY`、`S3_SECRET_KEY`、`S3_BUCKET` を読み込みます。これら 4 つの変数はすべて設定されている必要があり、不足している場合は初期化時にエラーがスローされます。認証情報はランタイム設定を通じて渡してください。ローカルの初期化では、ファイルを作成せずに、アプリケーションの作業ディレクトリを基準として設定されたパスを解決します。最初のストレージ操作時にルートが作成・検証され、並行する操作はこの処理を共有します。そのため、別のプロバイダーがアプリケーションにサービスを提供している場合、未使用のローカルアダプターはファイルシステムを変更しません。初期化に失敗した場合は待機中のすべての呼び出し元にエラーが通知され、ストレージの問題を修復した後に再試行できます。

S3 の初期化ではクライアントが作成され、ティアダウン時に破棄されます。アダプターがモジュールプロバイダーとして登録されている場合、ライフサイクルの所有権は Titan にあります。アダプターを直接構築する呼び出し元は、自身でライフサイクルメソッドを呼び出す必要があります。

`LocalAdapter.exists()` と `S3Adapter.exists()` のどちらも、オブジェクトが存在しない場合（ローカルでは `ENOENT`、S3 では HTTP 404 `NotFound` または `NoSuchKey`）に**のみ** `false` を返し、権限エラー（403）、安全でないパス、接続障害、および曖昧なエラーはそのまま伝播させます。使用量計算は、一見完全に見える部分的な合計を返すのではなく、読み取り不可能なディレクトリに遭遇した時点で失敗します。永続データは、封印されたアプリケーションおよび実行オーナーのランタイムの外部に保持してください。

## 操作 {#operations}

コピーを行う際は、元のオブジェクトキーを S3 アダプターに渡してください。`каталог/a b%20.png` のようなキーでも、空白とリテラルの `%20` の両方が保持されます。コピーヘッダーのエンコードはアダプターが行います。

| 機能領域 | メソッド |
| --- | --- |
| オブジェクトのバイトデータとメタデータ | `put`、`get`、`head`、`exists` |
| 一覧取得とコピー | `list`、`copy` |
| 削除 | `delete`、キー単位の失敗情報を含む `deleteMany` |
| 一時配信 | `getSignedUrl` |
| マルチパートアップロード | `createMultipartUpload`、`uploadPart`、`listParts`、`completeMultipartUpload`、`abortMultipartUpload` |
| 使用量 | `getStorageInfo` |

`put` は Node の `Readable` または `Buffer` と `PutOptions` を受け取ります。`get` はコンテンツメタデータ付きのストリームを返し、バイト範囲指定および条件付き読み取りをサポートしています。`list` は継続トークン（continuation token）を使用し、プレフィックスのグループ化が可能です。コピーおよびアップロードの結果には ETag が含まれ、バックエンドのバージョン ID が含まれる場合もあります。オプションの結果フィールドの有無からバージョニングの有無を推測しないでください。

| オプション契約 | フィールド |
| --- | --- |
| `PutOptions` | `contentType`、`cacheControl`、`contentDisposition`、`contentEncoding`、`contentLength`、`checksumSHA256`、`metadata` |
| `GetOptions` | `range`（`{ start: number; end: number }`）、`ifNoneMatch`、`ifModifiedSince`、`signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`、`destinationKey`、`metadata`、`metadataDirective`（`'COPY' \| 'REPLACE'`） |
| `ListOptions` | `prefix`、`delimiter`、`maxKeys`、`continuationToken` |

`S3Adapter` と `LocalAdapter` の両方で、`get(key, { signal })` と `head(key, { signal })` は `AbortSignal` を受け付けます。中断（abort）すると、保留中の SDK またはファイルシステムのリクエストがキャンセルされ、未取得の S3 ストリームがヘッダー受信中に破棄され、返却されたストリーム（バイト範囲読み取りを含む）も停止します。

`S3Adapter` は `getStorageInfo()` の結果を `60_000` ms（`STORAGE_INFO_CACHE_TTL`）の間キャッシュし、呼び出し元間で並行するコールドバケットスキャンを統合します（完全な走査が完了した場合にのみキャッシュに格納し、シャローコピーを返し、`onDestroy()` または再初期化時にアクティブなスキャンを中断します）。また、`deleteMany` の呼び出しを `1_000` キー単位のチャンク（`S3_DELETE_BATCH`）にバッチ分割し、`list()`、`listParts()`、`getStorageInfo()` で欠落・空白・循環・進行しない S3 ページネーショントークンを拒否し、`list()` のエントリでは `contentType: ''` を返します（保存された Content-Type を取得するには `head()` を使用してください）。S3 の読み取りトランスポートカウンターと HTTP エージェントのソケットキューは、`S3Adapter.getReadMetrics(): S3ReadMetrics`（`GET`/`HEAD`/`LIST` 向けの数値 `S3ReadCounters` と `pool: { active, idle, queued }` を公開し、`ListParts` やキャンセルされた待機は除外され、キー、バケット、エンドポイント、ヘッダーは含みません）を通じて確認できます。`LocalAdapter` では、`put()` は MD5 ETag を計算して `checksumSHA256` / `contentLength` を無視します。`get()` は条件不一致時に `new Error('Not Modified')` をスローします。`list()` は `maxKeys` のデフォルトを `1000` とし、無効な値に対して `RangeError` をスローします。`uploadPart()` は `partNumber` が `1..10000` の範囲にあるかを検証します。そして `getSignedUrl()` は `?expires=<ms>` を含むプレースホルダーのローカル `file` URI を返します。

### ストリーミング読み書きと署名付き URL {#streaming-and-signed-urls}

```typescript
import { Readable } from 'node:stream';
import type { StorageAdapter } from '@omnitron-dev/titan-storage';

export async function storeAndDownload(storage: StorageAdapter, key: string) {
  const { etag } = await storage.put(key, Readable.from([Buffer.from('report')]), {
    contentType: 'text/plain; charset=utf-8',
    cacheControl: 'private, max-age=60',
    metadata: { source: 'worker' },
  });

  const result = await storage.get(key, { range: { start: 0, end: 5 } });
  const downloadUrl = await storage.getSignedUrl(key, 300); // 5-minute TTL
  return { etag, contentLength: result.contentLength, downloadUrl, stream: result.body };
}
```

### マルチパートアップロードのフロー {#multipart-upload-flow}

```typescript
import type { StorageAdapter } from '@omnitron-dev/titan-storage';

export async function uploadLargeObject(
  storage: StorageAdapter,
  key: string,
  chunks: Buffer[],
) {
  const { uploadId } = await storage.createMultipartUpload({
    key,
    contentType: 'application/octet-stream',
  });

  try {
    for (let i = 0; i < chunks.length; i++) {
      const body = chunks[i]!;
      await storage.uploadPart({
        uploadId,
        key,
        partNumber: i + 1,
        body,
        contentLength: body.length,
      });
    }

    // Read authoritative part numbers and ETags back from the backend before finalizing.
    const uploaded = await storage.listParts(uploadId, key);
    return await storage.completeMultipartUpload(
      uploadId,
      key,
      uploaded.map(({ partNumber, etag }) => ({ partNumber, etag })),
    );
  } catch (error) {
    await storage.abortMultipartUpload(uploadId, key);
    throw error;
  }
}
```

ローカルストレージでは、サービスに対してルートディレクトリへの排他的な書き込みアクセス権を与えてください。オブジェクト操作は、ルート外へ脱出するパスやルート配下のシンボリックリンクを拒否します。`.uploads` ディレクトリと `.meta.json` サイドカーファイルはアダプターの管理対象です。リスト取得のカーソルは、それを発行したプレフィックスおよびデリミタに紐づきます。1 ページでは、オブジェクトとグループ化されたプレフィックスの両方が `maxKeys` に向けてカウントされます。

マルチパートアップロード ID は、元のオブジェクトキーにバインドされます。完了処理（finalization）では、指定されたパート番号と ETag を検証し、内容を置き換える前に同じファイルシステム上でオブジェクトを組み立てます。不正なパートの受領結果があった場合は、以前の内容が引き続き利用可能なまま残り、アップロード済みのパートは再試行可能な状態で保持されます。

マルチパートアップロードを完了する前に、バックエンドの正式なパート番号と ETag を取得するには `listParts` を使用してください。ローカルのマルチパート管理情報はメモリ上に保持されるため、プロセスの再起動時に失われます。この制約が許容できない場合は、永続化可能なバックエンドを使用してください。また、ローカルアダプターの署名付き URL の動作には、アプリケーション側の HTTP 配信ルートが必要です。S3 の使用量レポートはキャッシュされるため、アトミックなクォータゲートとしては機能しません。

## アプリケーション境界 {#application-boundary}

アダプターを呼び出す前に、許可されたオブジェクトキーを解決してください。リソースの所有権、アクセスポリシー、アップロード制限、およびトランザクションを伴うメタデータの変更は、アプリケーションサービス側で強制してください。ストレージ操作の成功のみを根拠として認可を判断しないでください。部分的な削除エラーは、クリーンアップジョブから可視状態を保つ必要があります。

エクスポートされたすべての型については、[コンポジション境界](../../foundations/composition.md)、[共有アクセスポリシー](../../auth/access-policy.md)、および [API インデックス](../../reference/api-index.mdx) を参照してください。

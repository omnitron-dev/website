---
id: "ja/titan/modules/storage"
slug: "/ja/docs/titan/modules/storage"
title: "titan-storage モジュール"
description: "単一のストリーミングアダプター契約の背後にあるローカルおよび S3 オブジェクトストレージ。"
locale: "ja"
canonicalId: "titan/modules/storage"
canonicalSha256: "47f8104d7ea852eb"
---

# titan-storage モジュール {#titan-storage}

`@omnitron-dev/titan-storage` は、`StorageAdapter`、`LocalAdapter`、`S3Adapter`、`StorageModule`、および `STORAGE_ADAPTER` インジェクショントークンを提供します。
オブジェクトのバイトデータとアダプターのライフサイクルを管理します。アカウントレコード、認可、テナント、クォータ、共有リンク、およびアプリケーションメタデータは、アプリケーションコード側の責務として残ります。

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

このモジュールは `StorageModule.forRoot({ backend: 's3' | 'local' })`（`forRootAsync` や `isGlobal` オプションはありません）を提供し、Titan の設定およびロガーの依存関係を使用して選択されたアダプターを 1 つ登録します。現在、パッケージには S3 SDK の依存関係が含まれています。ローカルバックエンドを選択すると S3 クライアントの初期化は回避されますが、インストールからそれらのパッケージが削除されるわけではありません。どちらのアダプターも同じサーバーサイドのストリーミングインターフェースを実装しており、これはブラウザーアップロードクライアントではありません。

## 設定とライフサイクル {#configuration-and-lifecycle}

| バックエンド | 設定 |
| --- | --- |
| ローカル | `storage.local.basePath`（デフォルトは `./data/storage`） |
| S3 | `storage.s3`: `bucket`、`accessKeyId`、`secretAccessKey`。オプションで `endpoint`、`region`（`'us-east-1'`）、`forcePathStyle`（`true`）、`maxSockets`（`200`）、`connectionTimeout`（`5000`）、`socketTimeout`（`30000`） |

`storage.s3` が指定されていない場合、S3 は環境変数から `S3_ENDPOINT`、`S3_ACCESS_KEY`、`S3_SECRET_KEY`、および `S3_BUCKET` を読み取ります。これら 4 つの変数はすべて設定されている必要があり、設定されていない場合は初期化時にエラーがスローされます。認証情報はランタイム設定を通じて指定してください。ローカルの初期化では、ファイルを作成せずにアプリケーションの作業ディレクトリに対して設定されたパスを解決します。最初のストレージ操作時にルートが作成および検証され、並行する操作はこの処理を共有します。そのため、別のプロバイダーがアプリケーションにサービスを提供している場合、未使用のローカルアダプターがファイルシステムを変更することはありません。初期化に失敗した場合、待機中のすべての呼び出し元にエラーが通知され、ストレージの問題が修復された後に再試行できます。

S3 の初期化ではクライアントを作成し、ティアダウンではクライアントを破棄します。アダプターがモジュールプロバイダーとして登録されている場合、ライフサイクルの管理権限は Titan に属します。アダプターを直接構築する呼び出し元は、自身でライフサイクルメソッドを呼び出す必要があります。

`LocalAdapter.exists()` は、存在しないオブジェクトに対して `false` を返す一方、パーミッションエラー、安全でないパス、および破損したメタデータはエラーとして伝播させます。`S3Adapter.exists()` は、`HeadObject` のあらゆるエラー（認証、パーミッション、ネットワーク障害を含む）に対して `false` を返すため、存在しないオブジェクトをトランスポートエラーや認証情報のエラーと区別する必要がある場合は `head()` を直接確認してください。使用量計算は、見かけ上完全な部分合計を返すのではなく、読み取り不可能なディレクトリがあると失敗します。永続データは、密閉されたアプリケーションおよび実行オーナーのランタイムの外部に保持してください。

## 操作 {#operations}

コピー時には、元のオブジェクトキーを S3 アダプターに渡してください。`каталог/a b%20.png` のようなキーは、スペースとリテラルな `%20` の両方を保持します。アダプターがコピーヘッダーをエンコードします。

| 対象領域 | メソッド |
| --- | --- |
| オブジェクトのバイトデータとメタデータ | `put`、`get`、`head`、`exists` |
| 一覧取得とコピー | `list`、`copy` |
| 削除 | `delete`、キーごとの失敗情報を含む `deleteMany` |
| 一時配信 | `getSignedUrl` |
| マルチパートアップロード | `createMultipartUpload`、`uploadPart`、`listParts`、`completeMultipartUpload`、`abortMultipartUpload` |
| 使用量 | `getStorageInfo` |

`put` は Node の `Readable` または `Buffer` と `PutOptions` を受け取り、`get` はコンテンツメタデータ付きのストリームを返し、バイト範囲指定と条件付き読み取りをサポートします。`list` は継続トークンを使用し、プレフィックスのグループ化が可能です。コピーおよびアップロードの結果には ETag が含まれ、バックエンドのバージョン ID が含まれる場合があります。オプションの結果フィールドからバージョニングの有無を推測しないでください。

| オプション契約 | フィールド |
| --- | --- |
| `PutOptions` | `contentType`、`cacheControl`、`contentDisposition`、`contentEncoding`、`contentLength`、`checksumSHA256`、`metadata` |
| `GetOptions` | `range`（`{ start: number; end: number }`）、`ifNoneMatch`、`ifModifiedSince` |
| `CopyOptions` | `sourceKey`、`destinationKey`、`metadata`、`metadataDirective`（`'COPY' \| 'REPLACE'`） |
| `ListOptions` | `prefix`、`delimiter`、`maxKeys`、`continuationToken` |

`S3Adapter` は `getStorageInfo()` の結果を `60_000` ミリ秒（`STORAGE_INFO_CACHE_TTL`）キャッシュし、`deleteMany` の呼び出しを `1_000` キーのチャンク（`S3_DELETE_BATCH`）にバッチ処理し、`list()` エントリで `contentType: ''` を返します（保存されたコンテンツタイプには `head()` を使用してください）。`LocalAdapter` では、`put()` は MD5 ETag を計算し、`checksumSHA256` / `contentLength` を無視します。`get()` は条件不一致時に `new Error('Not Modified')` をスローし、`list()` は `maxKeys` のデフォルトを `1000` に設定します（無効な値の場合は `RangeError` をスローします）。`uploadPart()` は `1..10000` の範囲で `partNumber` を検証し、`getSignedUrl()` は `?expires=<ms>` を含むプレースホルダーのローカル `file` URI を返します。

### ストリーミングの読み書きと署名付き URL {#streaming-and-signed-urls}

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

ローカルストレージでは、サービスにそのルートへの排他的な書き込みアクセス権を与えてください。オブジェクト操作は、ルート外へエスケープするパスおよびルート配下のシンボリックリンクを拒否します。`.uploads` ディレクトリと `.meta.json` サイドカーファイルはアダプターが所有します。一覧取得カーソルは、それを発行したプレフィックスとデリミタに紐づきます。1 ページでは、オブジェクトとグループ化されたプレフィックスの両方が `maxKeys` にカウントされます。

マルチパートアップロード ID は、元のオブジェクトキーにバインドされます。ファイナライズ処理では、指定されたパート番号と ETag を検証し、内容を置き換える前に同じファイルシステム上でオブジェクトを組み立てます。不正なパートの受け取りが発生した場合でも、以前のコンテンツは利用可能なまま残り、アップロード済みのパートは再試行できる状態で保持されます。

マルチパートアップロードを完了する前に、バックエンドの権威あるパート番号と ETag を取得するには `listParts` を使用してください。ローカルのマルチパート管理情報はメモリ上に保持されるため、プロセスの再起動時に失われます。この制約が許容できない場合は、永続化可能なバックエンドを使用してください。また、ローカルアダプターの署名付き URL の動作には、アプリケーション側の HTTP 配信ルートが必要です。S3 の使用量レポートはキャッシュされるため、アトミックなクォータゲートではありません。

## アプリケーション境界 {#application-boundary}

アダプターを呼び出す前に、許可されたオブジェクトキーを解決してください。リソースの所有権、アクセスポリシー、アップロード制限、およびトランザクションを伴うメタデータの変更は、アプリケーションサービス内で強制してください。ストレージ操作の成功のみから認可を推測しないでください。部分的な削除エラーは、クリーンアップジョブから可視状態を保つ必要があります。

エクスポートされるすべての型については、[構成境界](../../foundations/composition.md)、[共有アクセスポリシー](../../auth/access-policy.md)、および [API インデックス](../../reference/api-index.mdx) を参照してください。

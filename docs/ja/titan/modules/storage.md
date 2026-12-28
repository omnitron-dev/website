---
id: "ja/titan/modules/storage"
slug: "/ja/docs/titan/modules/storage"
title: "titan-storage モジュール"
description: "単一のストリーミングアダプターコントラクトの背後に、ローカルおよび S3 オブジェクトストレージを統合します。"
locale: "ja"
canonicalId: "titan/modules/storage"
canonicalSha256: "dbeb31d880c0a5bc"
---

# titan-storage モジュール {#titan-storage}

`@omnitron-dev/titan-storage` は、`StorageAdapter`、`LocalAdapter`、`S3Adapter`、`StorageModule`、および `STORAGE_ADAPTER` インジェクショントークンを提供します。
オブジェクトのバイトデータとアダプターのライフサイクルを管理します。アカウントレコード、認可、テナント、クォータ、共有リンク、およびアプリケーションメタデータは、引き続きアプリケーションコード側の責務となります。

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

このモジュールは、Titan の設定およびロガーの依存関係を使用して、選択された 1 つのアダプターを登録します。現在のパッケージには S3 SDK の依存関係が含まれており、ローカルバックエンドを選択した場合は S3 クライアントの初期化は回避されますが、それらのパッケージがインストールから除外されるわけではありません。どちらのアダプターも同じサーバーサイドのストリーミングインターフェースを実装しており、ブラウザ用のアップロードクライアントではありません。

## 設定とライフサイクル {#configuration-and-lifecycle}

| バックエンド | 設定 |
| --- | --- |
| ローカル | `storage.local.basePath`。デフォルトは `./data/storage` |
| S3 | `storage.s3`: `bucket`、`accessKeyId`、`secretAccessKey`。オプションで `endpoint`、`region`、`forcePathStyle`、`maxSockets`、`connectionTimeout`、`socketTimeout` |

`storage.s3` が指定されていない場合、S3 は環境変数から `S3_ENDPOINT`、`S3_ACCESS_KEY`、`S3_SECRET_KEY`、`S3_BUCKET` を読み込みます。認証情報はランタイム設定を通じて渡してください。ローカルの初期化では、ファイルを作成せずにアプリケーションの作業ディレクトリを基準として設定パスを解決します。最初のストレージ操作時にルートディレクトリの作成と検証が行われ、同時実行される操作はこの処理を共有します。したがって、別のプロバイダーがアプリケーションにサービスを提供している場合、未使用のローカルアダプターはファイルシステムを変更しません。初期化に失敗した場合は待機中のすべての呼び出し元に通知され、ストレージの問題を修復した後に再試行できます。

S3 の初期化ではクライアントを作成し、破棄（teardown）時にそれを終了します。アダプターがモジュールプロバイダーとして登録されている場合、ライフサイクルの所有権は Titan にあります。アダプターを直接インスタンス化する呼び出し元は、自身でそのライフサイクルメソッドを呼び出す必要があります。

存在しないオブジェクトに対して `exists()` は `false` を返します。権限エラー、安全でないパス、および破損したメタデータは引き続きエラーとなります。使用量の計算では、読み取り不可能なディレクトリがあった場合、不完全な合計値を一見完全な値であるかのように返すのではなく、エラーとして失敗します。永続データは、封印されたアプリケーションランタイムおよび実行オーナーランタイムの外部に配置してください。

## 操作 {#operations}

コピー時には、元のオブジェクトキーをそのまま S3 アダプターに渡してください。`каталог/a b%20.png` のようなキーでは、スペースとリテラル文字列 `%20` の両方がそのまま保持されます。コピーヘッダーのエンコードはアダプターが行います。

| サーフェス | メソッド |
| --- | --- |
| オブジェクトのバイトデータとメタデータ | `put`、`get`、`head`、`exists` |
| 一覧取得とコピー | `list`、`copy` |
| 削除 | `delete`、キーごとの失敗情報を返す `deleteMany` |
| 一時配信 | `getSignedUrl` |
| マルチパートアップロード | `createMultipartUpload`、`uploadPart`、`listParts`、`completeMultipartUpload`、`abortMultipartUpload` |
| 使用量 | `getStorageInfo` |

`put` は Node の `Readable` または `Buffer` と `PutOptions` を受け取ります。`get` はコンテンツメタデータ付きのストリームを返し、バイト範囲指定および条件付き読み取りをサポートします。`list` は継続トークン（continuation token）を使用し、プレフィックスのグループ化が可能です。コピーおよびアップロードの結果には ETag が含まれ、バックエンドのバージョン ID が含まれる場合もあります。ただし、このオプショナルな結果フィールドの有無からバージョニング機能を推測しないでください。

| オプションコントラクト | フィールド |
| --- | --- |
| `PutOptions` | `contentType`、`cacheControl`、`contentDisposition`、`contentEncoding`、`contentLength`、`checksumSHA256`、`metadata` |
| `GetOptions` | `range`（`{ start, end? }`）、`ifNoneMatch`、`ifModifiedSince` |
| `CopyOptions` | `metadataDirective`（`'COPY' \| 'REPLACE'`）、`contentType`、`metadata` |
| `ListOptions` | `prefix`、`delimiter`、`maxKeys`、`continuationToken` |

`S3Adapter` は `getStorageInfo()` の結果を `60_000` ミリ秒（`STORAGE_INFO_CACHE_TTL`）キャッシュし、`deleteMany` の呼び出しを `1_000` キー単位（`S3_DELETE_BATCH`）のチャンクに分割してバッチ処理します。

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

### マルチパートアップロードの流れ {#multipart-upload-flow}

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

ローカルストレージの場合、サービスにルートディレクトリへの排他的な書き込みアクセス権を与えてください。オブジェクト操作では、ルート外へエスケープするパスやルート配下のシンボリックリンクが拒否されます。`.uploads` ディレクトリと `.meta.json` サイドカーファイルはアダプターの管理対象です。一覧取得のカーソルは、それを発行したプレフィックスおよびデリミターに紐付きます。1 ページあたりの `maxKeys` には、オブジェクトとグループ化されたプレフィックスの両方がカウントされます。

マルチパートアップロード ID は、元のオブジェクトキーにバインドされます。完了処理（finalization）では、指定されたパート番号と ETag を検証し、内容を置き換える前に同じファイルシステム上でオブジェクトを組み立てます。不正なパートのレシートが渡された場合、以前の内容は引き続き利用可能なまま残り、アップロード済みのパートも再試行できる状態で保持されます。

マルチパートアップロードを完了する前に、`listParts` を使用してバックエンドが持つ正式なパート番号と ETag を取得してください。ローカルでのマルチパート管理情報はメモリ上に保持されるため、プロセスの再起動時に失われます。その制約を許容できない場合は、永続性のあるバックエンドを使用してください。また、ローカルアダプターの署名付き URL 機能には、アプリケーション側の HTTP 配信ルートも必要になります。S3 の使用量レポートはキャッシュされるため、厳密なアトミッククォータゲートとしては機能しません。

## アプリケーションの境界 {#application-boundary}

アダプターを呼び出す前に、許可されたオブジェクトキーを解決してください。リソースの所有権、アクセスポリシー、アップロード上限、およびトランザクションを伴うメタデータ変更は、アプリケーションサービス側で強制してください。ストレージ操作が成功したことだけをもって認可済みと判断してはなりません。また、部分的な削除エラーはクリーンアップジョブから参照できるように維持する必要があります。

エクスポートされる型の全容については、[コンポジションの境界](../../foundations/composition.md)、[共有アクセスポリシー](../../auth/access-policy.md)、および [API インデックス](../../reference/api-index.mdx) を参照してください。

---
id: "ja/titan/modules/storage"
slug: "/ja/docs/titan/modules/storage"
title: "titan-storage モジュール"
description: "単一のストリーミングアダプター契約でローカルおよび S3 オブジェクトストレージを扱います。"
locale: "ja"
canonicalId: "titan/modules/storage"
canonicalSha256: "ef5a8cc8e212e2c4"
---

# titan-storage モジュール {#titan-storage}

`@omnitron-dev/titan-storage` は、`StorageAdapter`、`LocalAdapter`、`S3Adapter`、`StorageModule`、および `STORAGE_ADAPTER` インジェクショントークンを提供します。オブジェクトのバイトデータおよびアダプターのライフサイクルを管理します。アカウントレコード、認可、テナント、クォータ、共有リンク、およびアプリケーションメタデータは引き続きアプリケーションコード側で管理します。

```ts
import { StorageModule } from '@omnitron-dev/titan-storage';

const storage = StorageModule.forRoot({ backend: 'local' });
// Include `storage` in the application's module imports.
```

このモジュールは、Titan の設定およびロガー依存関係を使用して、選択された 1 つのアダプターを登録します。現在このパッケージには S3 SDK の依存関係が含まれています。ローカルバックエンドを選択すると S3 クライアントの初期化は回避されますが、これらのパッケージがインストールから除外されるわけではありません。どちらのアダプターも同じサーバーサイドのストリーミングインターフェースを実装しており、これはブラウザー用のアップロードクライアントではありません。

## 設定とライフサイクル {#configuration-and-lifecycle}

| バックエンド | 設定 |
| --- | --- |
| Local | `storage.local.basePath`（デフォルトは `./data/storage`） |
| S3 | `storage.s3`: `bucket`、`accessKeyId`、`secretAccessKey`。オプションで `endpoint`、`region`、`forcePathStyle`、`maxSockets`、`connectionTimeout`、`socketTimeout` |

`storage.s3` が指定されていない場合、S3 は環境変数から `S3_ENDPOINT`、`S3_ACCESS_KEY`、`S3_SECRET_KEY`、`S3_BUCKET` を読み取ります。認証情報はランタイム設定を通じて指定してください。ローカルの初期化では、ファイルを作成せずにアプリケーションの作業ディレクトリを基準として設定パスを解決します。最初のストレージ操作でルートが作成・検証され、同時実行される操作はこの処理を共有します。そのため、別のプロバイダーがアプリケーションにサービスを提供している場合、未使用のローカルアダプターはファイルシステムに変更を加えません。初期化に失敗した場合は待機中のすべての呼び出し元に通知され、ストレージの問題が修復された後に再試行できます。

S3 の初期化ではクライアントが作成され、ティアダウン時に破棄されます。アダプターがモジュールプロバイダーとして登録されている場合、ライフサイクルの所有権は Titan に属します。アダプターを直接構築する呼び出し元は、自身でそのライフサイクルを呼び出す必要があります。

`exists()` はオブジェクトが存在しない場合に `false` を返します。権限エラー、安全でないパス、および破損したメタデータは引き続きエラーとして扱われます。使用量計算は、読み取り不可能なディレクトリに遭遇した際、一見完全に見える部分的な合計を返すのではなく失敗します。永続データは、密閉されたアプリケーションおよび実行オーナーのランタイムの外部に保持してください。

## 操作 {#operations}

コピー時には、元のオブジェクトキーを S3 アダプターに渡してください。`каталог/a b%20.png` のようなキーは、スペースとリテラルの `%20` の両方を保持します。アダプターがコピーヘッダーをエンコードします。

| 機能領域 | メソッド |
| --- | --- |
| オブジェクトのバイトデータとメタデータ | `put`、`get`、`head`、`exists` |
| 一覧取得とコピー | `list`、`copy` |
| 削除 | `delete`、キーごとの失敗情報を含む `deleteMany` |
| 一時的な配信 | `getSignedUrl` |
| マルチパートアップロード | `createMultipartUpload`、`uploadPart`、`listParts`、`completeMultipartUpload`、`abortMultipartUpload` |
| 使用量 | `getStorageInfo` |

`put` は Node の `Readable` または `Buffer` と `PutOptions` を受け取ります。`get` はコンテンツメタデータを含むストリームを返し、バイト範囲指定および条件付き読み取りをサポートします。`list` は継続トークンを使用し、プレフィックスのグループ化が可能です。コピーおよびアップロードの結果には ETag が含まれ、バックエンドのバージョン ID が含まれる場合があります。オプショナルな結果フィールドからバージョニングの有無を推論しないでください。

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

ローカルストレージの場合、サービスにそのルートへの排他的な書き込みアクセス権を与えてください。オブジェクト操作は、ルート外へエスケープするパスおよびルート配下のシンボリックリンクを拒否します。`.uploads` ディレクトリと `.meta.json` サイドカーファイルはアダプターが所有します。一覧取得のカーソルは、それを発行したプレフィックスおよび区切り文字に紐づきます。ページはオブジェクトとグループ化されたプレフィックスの両方を `maxKeys` にカウントします。

マルチパートアップロード ID は元のオブジェクトキーにバインドされます。完了処理では、指定されたパート番号と ETag を検証し、コンテンツを置き換える前に同じファイルシステム上でオブジェクトを組み立てます。不正なパートの受領情報があった場合、以前のコンテンツは利用可能なまま維持され、アップロードされたパートは再試行可能な状態で保持されます。

マルチパートアップロードを完了する前に、`listParts` を使用してバックエンドの信頼できるパート番号と ETag を取得してください。ローカルのマルチパート管理情報はメモリ上に保持されるため、プロセスの再起動時に失われます。その制約が許容できない場合は、永続的なバックエンドを使用してください。また、ローカルアダプターの署名付き URL の動作には、アプリケーション側の HTTP 配信ルートが必要です。S3 の使用量レポートはキャッシュされており、アトミックなクォータゲートではありません。

## アプリケーション境界 {#application-boundary}

アダプターを呼び出す前に、許可されたオブジェクトキーを解決してください。リソースの所有権、アクセスポリシー、アップロード制限、およびトランザクションを伴うメタデータ変更はアプリケーションサービス内で強制してください。ストレージ操作の成功のみから認可を導き出してはなりません。部分的な削除エラーは、クリーンアップジョブから可視状態を保つ必要があります。

エクスポートされる全型定義については、[構成境界](../../foundations/composition.md)、[共有アクセスポリシー](../../auth/access-policy.md)、および [API インデックス](../../reference/api-index.mdx) を参照してください。

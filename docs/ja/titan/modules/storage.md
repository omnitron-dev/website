---
id: "ja/titan/modules/storage"
slug: "/ja/docs/titan/modules/storage"
title: "titan-storage モジュール"
description: "単一のストリーミングアダプター契約でローカルおよび S3 オブジェクトストレージを提供します。"
locale: "ja"
canonicalId: "titan/modules/storage"
canonicalSha256: "e1a9899d2412659e"
---

# titan-storage モジュール {#titan-storage}

`@omnitron-dev/titan-storage` は、`StorageAdapter`、`LocalAdapter`、`S3Adapter`、`S3Destination`、`S3PutOutcomeUnknownError`、`S3PutAcknowledgementError`、`StorageModule`、および `STORAGE_ADAPTER` インジェクショントークンを提供します。オブジェクトのバイトデータとアダプターのライフサイクルを担当し、アカウントレコード、認可、テナント、クォータ、共有リンク、およびアプリケーションメタデータはアプリケーション側のコードに残ります。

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

このモジュールは `StorageModule.forRoot({ backend: 's3' | 'local' })` を提供しており（`forRootAsync` や `isGlobal` オプションはありません）、Titan の設定およびロガーの依存関係を使用して、選択された 1 つのアダプターを登録します。現在、パッケージには S3 SDK の依存関係が含まれており、ローカルバックエンドを選択すると S3 クライアントの初期化は回避されますが、それらのパッケージがインストールから除外されるわけではありません。どちらのアダプターも同じサーバーサイドのストリーミングインターフェースを実装しており、これはブラウザー用のアップロードクライアントではありません。

## 設定とライフサイクル {#configuration-and-lifecycle}

| バックエンド | 設定 |
| --- | --- |
| ローカル | `storage.local.basePath`（デフォルトは `./data/storage`） |
| S3 | `storage.s3`: `bucket`、`accessKeyId`、`secretAccessKey`、およびオプションの `endpoint`、`region`（`'us-east-1'`）、`forcePathStyle`（`true`）、`maxSockets`（`200`）、`connectionTimeout`（`5000`）、`socketTimeout`（`30000`） |

`storage.s3` が存在しない場合、S3 は環境変数から `S3_ENDPOINT`、`S3_ACCESS_KEY`、`S3_SECRET_KEY`、`S3_BUCKET` を読み取ります。これら 4 つの変数はすべて設定されている必要があり、不足している場合は初期化時に例外がスローされます。認証情報はランタイム設定を通じて提供してください。ローカルの初期化では、ファイルを作成せずにアプリケーションの作業ディレクトリを基準として設定済みパスを解決します。最初のストレージ操作時にルートが作成・検証され、並行する操作はこの処理を共有します。したがって、別のプロバイダーがアプリケーションを処理している場合、未使用のローカルアダプターはファイルシステムを変更しません。初期化に失敗した場合は待機中のすべての呼び出し元に結果が伝播され、ストレージの問題を修復した後に再試行できます。

S3 の初期化では、1 つの HTTP ソケットプールを共有する 2 つの SDK クライアント（標準のリトライクライアントと、`singleAttempt: true` 書き込み用の単一試行専用クライアント）が作成され、バケット名やエンドポイントの値はログに出力されません。`toJSON()` は `{ backend: 's3' }` を返すため、アダプターをシリアライズしても設定、認証情報、またはクライアントが漏洩することはありません。`onDestroy()` は両方のクライアントを破棄し、アクティブな接続先をクリアします。アダプターがモジュールプロバイダーとして登録されている場合、ライフサイクルの所有権は Titan に属します。アダプターを直接構築する呼び出し元は、自身でライフサイクルメソッドを呼び出す必要があります。

### S3 接続先の固定（Pinning） {#pinning-an-s3-destination}

環境由来の AWS エンドポイントや変更されたランタイム設定ではなく、レビュー済みの特定のバケットとエンドポイントをストレージ操作の対象とする必要がある場合は、独立した信頼できるプランから読み込んだ `S3Destination`（`endpoint`、`bucket`、`region`、`forcePathStyle`）を固定してください。

- `S3Adapter.createVerified(config, logger, expected)` は新しいアダプターを初期化し、ネットワーク呼び出しを行わずにアクティブなルートを検証します。検証に失敗した場合はアダプターを破棄します（`onDestroy()` の呼び出し責任は引き続き呼び出し元にあります）。
- DI で注入されたアダプターでは、`storage instanceof S3Adapter` で型を絞り込み、初期化後に `storage.assertDestination(expected)` を呼び出します。
- `endpoint` は認証情報を含まない明示的な HTTP または HTTPS のオリジンである必要があり（ユーザー情報、パスプレフィックス、クエリ文字列、フラグメントは不可）、`bucket`、`region`（デフォルト `'us-east-1'`）、および `forcePathStyle`（デフォルト `true`）が完全に一致する必要があります。
- 固定されると、ミドルウェアは**リトライ**、`getSignedUrl()`、および `getStorageInfo()`（キャッシュされた使用量を返す前であっても）を含むすべての SDK ディスパッチの前に、現在の設定と解決された HTTP リクエスト（`protocol`、`hostname`、`port`、およびバケットパスプレフィックス）の両方を検証します。
- 接続先の不一致、無効なルート、または設定のドリフトが検出された場合、認証情報、URL、またはバケット名を漏洩させることなく、サニタイズされたエラー `S3 destination is unavailable or has changed` をスローします。固定されたアダプターは再初期化を拒否します（`onDestroy()` の後でも `onInit()` は例外をスローします）。設定を変更したり認証情報をローテーションしたりした後は、新しい `S3Adapter` を構築してください。

接続先の固定は、解決されたリクエストルートを期待されるプランと照合して検証するものであり、DNS 名やプロキシの背後に何があるかを特定したり、すでにディスパッチされたリクエストをキャンセルしたり、呼び出し元の認可を証明したりすることはできません。

```ts
import {
  S3Adapter,
  type S3Destination,
} from '@omnitron-dev/titan-storage';
import type { ConfigService } from '@omnitron-dev/titan/module/config';
import type { ILoggerModule } from '@omnitron-dev/titan/module/logger';

const expected: S3Destination = {
  endpoint: 'https://s3.internal.example:9000',
  bucket: 'approved-artifacts',
  region: 'us-east-1',
  forcePathStyle: true,
};

export async function withPinnedStorage<T>(
  config: ConfigService,
  logger: ILoggerModule,
  work: (storage: S3Adapter) => Promise<T>,
): Promise<T> {
  const storage = await S3Adapter.createVerified(config, logger, expected);
  try {
    return await work(storage);
  } finally {
    storage.onDestroy();
  }
}
```

`LocalAdapter.exists()` と `S3Adapter.exists()` は、どちらもオブジェクトが存在しない場合（ローカルでは `ENOENT`、S3 では HTTP 404 の `NotFound` または `NoSuchKey`）に**のみ** `false` を返し、権限エラー（403）、安全でないパス、接続失敗、および曖昧なエラーはそのまま伝播させます。使用量の計算では、見かけ上完全に見える部分的な合計値を返すのではなく、読み取り不可能なディレクトリに遭遇した時点で失敗します。永続データは、密閉された（sealed）アプリケーションランタイムおよび実行オーナーランタイムの外部に保持してください。

## 操作 {#operations}

コピー時には、元のオブジェクトキーをそのまま S3 アダプターに渡してください。`каталог/a b%20.png` のようなキーでは、スペースとリテラル文字列 `%20` の両方が保持されます。コピーヘッダーのエンコードはアダプターが行います。

| 機能領域 | メソッド |
| --- | --- |
| オブジェクトのバイトデータとメタデータ | `put`、`get`、`head`、`exists` |
| 一覧取得とコピー | `list`、`copy` |
| 削除 | `delete`、キー単位の失敗情報を返す `deleteMany` |
| 一時的な配信 | `getSignedUrl` |
| マルチパートアップロード | `createMultipartUpload`、`uploadPart`、`listParts`、`completeMultipartUpload`、`abortMultipartUpload` |
| 使用量 | `getStorageInfo` |

`put` は Node の `Readable` または `Buffer` と `PutOptions` を受け取ります。`get` はコンテンツメタデータ付きのストリームを返し、バイト範囲指定および条件付き読み取りをサポートします。`list` は継続トークンを使用し、プレフィックスのグループ化が可能です。コピーおよびアップロードの結果には ETag が含まれ、バックエンドのバージョン ID が含まれる場合もあります。オプショナルな結果フィールドの有無からバージョニングの有効性を推測しないでください。

| オプション契約 | フィールド |
| --- | --- |
| `PutOptions` | `contentType`、`singleAttempt?: boolean`、`cacheControl`、`contentDisposition`、`contentEncoding`、`contentLength`、`checksumSHA256`、`metadata` |
| `GetOptions` | `range`（`{ start: number; end: number }`）、`ifNoneMatch`、`ifModifiedSince`、`signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`、`destinationKey`、`metadata`、`metadataDirective`（`'COPY' \| 'REPLACE'`） |
| `ListOptions` | `prefix`、`delimiter`、`maxKeys`、`continuationToken` |

`get(key, { signal })` および `head(key, { signal })` は、`S3Adapter` と `LocalAdapter` の両方で `AbortSignal` を受け取ります。アボートすると、保留中の SDK またはファイルシステムリクエストがキャンセルされ、ヘッダー処理中の未取得 S3 ストリームが破棄され、返されたストリーム（バイト範囲読み取りを含む）が停止します。

`S3Adapter` は `getStorageInfo()` の結果を `60_000` ms（`STORAGE_INFO_CACHE_TTL`）間キャッシュし、複数の呼び出し元からの並行するコールドバケットスキャンを統合します（完全な走査が完了した場合のみキャッシュを格納し、シャローコピーを返し、`onDestroy()` または再初期化時にはアクティブなスキャンを中断します）。また、`list()`、`listParts()`、`getStorageInfo()` において欠落・空白・循環・進行しない S3 ページネーショントークンを拒否し、`list()` エントリでは `contentType: ''` を返します（保存されたコンテンツタイプを取得するには `head()` を使用してください）。S3 読み取りトランスポートカウンターと HTTP エージェントソケットキューは `S3Adapter.getReadMetrics(): S3ReadMetrics` で検査できます（`GET` / `HEAD` / `LIST` 用の数値型 `S3ReadCounters` と `pool: { active, idle, queued }` を公開し、`ListParts` およびキャンセルされた待機タスクは除外され、キー・バケット・エンドポイント・ヘッダーは含まれません）。`LocalAdapter` では、`put()` は MD5 ETag を計算して `checksumSHA256`、`contentLength`、`singleAttempt` を無視し、`get()` は条件不一致時に `new Error('Not Modified')` をスローします。また、`list()` は `maxKeys` のデフォルトを `1000` に設定し（無効な値に対しては `RangeError` をスロー）、`uploadPart()` は `partNumber` が `1..10000` の範囲内にあるかを検証し、`getSignedUrl()` は `?expires=<ms>` を含むプレースホルダーのローカル `file` URI を返します。

### 単一試行（Single-attempt）の S3 アップロード {#single-attempt-s3-uploads}

容量制御されたジョブやべき等性が追跡されるジョブに属するアップロードで、S3 SDK に `PutObject` を自動リトライさせてはならない場合は、`PutOptions` に `singleAttempt: true` を渡してください。アダプターは通常の PUT、読み取り、コピー、マルチパートアップロード、または並行する呼び出し元に影響を与えることなく、分離された専用クライアント（`maxAttempts: 1`、`followRegionRedirects: false`）を通じてそのリクエストを送信します。

- **ディスパッチ前のエラーまたは明示的な拒否**はそのまま伝播します：通信ディスパッチ前の検証・署名・固定接続先エラー、HTTP `3xx`（リダイレクトを追跡しない `301`/`307` を含む）、`408` を除く明示的な `4xx`、HTTP `507`、および `XMinioStorageFull`。
- **ディスパッチ後の曖昧な失敗**（接続切断、`408`、`507`/`XMinioStorageFull` 以外の `5xx`）では、`S3PutOutcomeUnknownError` がスローされます（`code: 'S3_PUT_OUTCOME_UNKNOWN'`、`cause` は保持され、`error.key` はオブジェクトキーを返しますが、`error.message` と JSON シリアライズからは除外されます）。
- `singleAttempt: true` の成功レスポンスで **ETag が欠落または空白**の場合は、`S3PutAcknowledgementError` がスローされます（`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'` であり、`S3PutOutcomeUnknownError` ではありません）。通常の PUT は既存の `{ etag }` 返却動作を維持します。

ディスパッチ前に一意のオブジェクトキー、操作 ID、および期待されるダイジェストを記録し、結果が不明な場合は同じアダプター上で `head(key)` と `get(key)` を用いて照合してください。アップロードエラーや後続の読み取り結果をアプリケーションのコミット証明として扱うのではなく、永続化されたアプリケーション側の証跡に依拠してください。`singleAttempt` は SDK のリトライのみを制限するものであり、呼び出し元のリプレイやプロキシによるリトライを防ぐものではありません。

```ts
import {
  S3PutAcknowledgementError,
  S3PutOutcomeUnknownError,
  type StorageAdapter,
} from '@omnitron-dev/titan-storage';

export async function uploadOnce(
  storage: StorageAdapter,
  key: string,
  bytes: Buffer,
  operationId: string,
) {
  try {
    const receipt = await storage.put(key, bytes, {
      contentType: 'application/octet-stream',
      metadata: { operation: operationId },
      singleAttempt: true,
    });
    return { outcome: 'acknowledged', receipt } as const;
  } catch (error) {
    if (error instanceof S3PutAcknowledgementError) {
      return { outcome: 'missing-receipt', key, operationId } as const;
    }
    if (error instanceof S3PutOutcomeUnknownError) {
      return { outcome: 'unknown', key: error.key, operationId } as const;
    }
    throw error;
  }
}
```

### 一括削除のレシート {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` は事前に `keys` のスナップショットを取得して重複を排除し（呼び出し後に元の配列を変更しても影響せず、キーの正確な文字列が保持されます）、バッチを送信する前にすべてのエントリが空でない文字列であることを検証します（違反時は `Invalid S3 deletion key`）。キーは `1_000` 件ごとのバッチ（`S3_DELETE_BATCH`、`Quiet: false`）で送信され、各バッチで要求されたすべてのキーが、`Deleted` と `Errors` のいずれかに一致する文字列として**ちょうど 1 回**出現しなければなりません。

- 欠落しているキーがある場合は `Incomplete S3 deletion result` で reject されます。
- 空白、重複、矛盾（`Deleted` と `Errors` の両方に含まれる）、または無関係なキーがある場合は `Unexpected or repeated S3 deletion result` で reject されます。
- キー単位のエラーメッセージは `Message || Code || 'Deletion failed'` にフォールバックします。

reject が発生すると、後続のバッチが送信される前に処理が直ちに停止します。先行するバッチですでにオブジェクトが削除されている可能性があるため、呼び出し元は reject 時に先行バッチのキーを照合し、Promise が resolve した場合でも必ず `errors` を確認する必要があります。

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

ローカルストレージを使用する場合は、ルートディレクトリに対する排他的な書き込みアクセス権をサービスに付与してください。オブジェクト操作は、ルート外へ脱出するパスおよびルート配下のシンボリックリンクを拒否します。`.uploads` ディレクトリと `.meta.json` サイドカーファイルはアダプターの管理対象です。一覧取得のカーソルは、それを発行したプレフィックスおよび区切り文字に紐づきます。1 ページあたりの `maxKeys` には、オブジェクトとグループ化されたプレフィックスの両方がカウントされます。

マルチパートアップロード ID は、元のオブジェクトキーに紐づけられます。完了処理では、指定されたパート番号と ETag を検証し、元の内容を置き換える前に同じファイルシステム上でオブジェクトを組み立てます。不正なパートレシートがあった場合でも、以前の内容は引き続き利用可能であり、アップロード済みのパートは再試行可能な状態で保持されます。

マルチパートアップロードを完了する前に、`listParts` を使用してバックエンドが保持する正式なパート番号と ETag を取得してください。ローカルアダプターのマルチパート管理情報はインメモリで保持されるため、プロセスの再起動時に失われます。この制約を許容できない場合は、永続的なバックエンドを使用してください。また、ローカルアダプターの署名付き URL 機能を利用するには、アプリケーション側の HTTP 配信ルートも必要です。S3 の使用量レポートはキャッシュされるため、アトミックなクォータゲートとしては機能しません。

## アプリケーション境界 {#application-boundary}

アダプターを呼び出す前に、許可されたオブジェクトキーを解決してください。リソースの所有権、アクセスポリシー、アップロード制限、およびトランザクションを伴うメタデータ変更はアプリケーションサービス側で強制してください。ストレージ操作の成功のみをもって認可が成立したとみなしてはなりません。部分的な削除エラーは、クリーンアップジョブから参照できる状態に維持する必要があります。

エクスポートされているすべての型の詳細については、[構成の境界](../../foundations/composition.md)、[共有アクセスポリシー](../../auth/access-policy.md)、および [API インデックス](../../reference/api-index.mdx) を参照してください。

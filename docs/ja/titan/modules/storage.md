---
id: "ja/titan/modules/storage"
slug: "/ja/docs/titan/modules/storage"
title: "titan-storage モジュール"
description: "単一のストリーミングアダプター契約でローカルおよび S3 オブジェクトストレージを提供します。"
locale: "ja"
canonicalId: "titan/modules/storage"
canonicalSha256: "080af754aee4f108"
---

# titan-storage モジュール {#titan-storage}

`@omnitron-dev/titan-storage` は、`StorageAdapter`、`LocalAdapter`、`S3Adapter`、`S3Destination`、`S3PutOutcomeUnknownError`、`S3PutAcknowledgementError`、`S3DeleteVersionOutcomeUnknownError`、`StorageModule`、および `STORAGE_ADAPTER` インジェクショントークンを提供します。オブジェクトのバイトデータおよびアダプターのライフサイクルはこのパッケージが管理します。アカウントレコード、認可、テナント、クォータ、共有リンク、およびアプリケーションメタデータは、引き続きアプリケーションコード側の責務となります。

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

このモジュールは `StorageModule.forRoot({ backend: 's3' | 'local' })`（`forRootAsync` や `isGlobal` オプションはありません）を提供し、Titan の設定およびロガーの依存関係を使用して、選択された 1 つのアダプターを登録します。現在、このパッケージには S3 SDK の依存関係が含まれています。ローカルバックエンドを選択すると S3 クライアントの初期化は回避されますが、インストール対象からそれらのパッケージが除外されるわけではありません。どちらのアダプターも同じサーバーサイドのストリーミングインターフェースを実装しており、これはブラウザ向けのアップロードクライアントではありません。

## 設定とライフサイクル {#configuration-and-lifecycle}

| バックエンド | 設定 |
| --- | --- |
| ローカル | `storage.local.basePath`（デフォルトは `./data/storage`） |
| S3 | `storage.s3`: `bucket`、`accessKeyId`、`secretAccessKey`、およびオプションの `endpoint`、`region`（`'us-east-1'`）、`forcePathStyle`（`true`）、`maxSockets`（`200`）、`connectionTimeout`（`5000`）、`socketTimeout`（`30000`） |

`storage.s3` が存在しない場合、S3 は環境変数から `S3_ENDPOINT`、`S3_ACCESS_KEY`、`S3_SECRET_KEY`、`S3_BUCKET` を読み取ります。これら 4 つの変数はすべて設定されている必要があり、不足している場合は初期化時に例外がスローされます。認証情報はランタイム設定を通じて指定してください。ローカルの初期化では、ファイルを作成せずにアプリケーションの作業ディレクトリを基準として設定パスを解決します。最初のストレージ操作でルートが作成および検証され、並行する操作はこの処理を共有します。そのため、別のプロバイダーがアプリケーションにサービスを提供している場合、未使用のローカルアダプターがファイルシステムを変更することはありません。初期化に失敗すると待機中のすべての呼び出し元に失敗が通知され、ストレージの問題を修復した後に再試行できます。

S3 の初期化では、1 つの HTTP ソケットプールを共有する 2 つの SDK クライアント（標準のリトライクライアントと、`singleAttempt: true` の書き込み用の専用単一試行クライアント）が作成され、バケットやエンドポイントの値はログに出力されません。`toJSON()` は `{ backend: 's3' }` を返すため、アダプターをシリアライズしても設定、認証情報、またはクライアントが漏洩することはありません。`onDestroy()` は両方のクライアントを破棄し、アクティブな宛先をクリアします。アダプターがモジュールプロバイダーとして登録されている場合、ライフサイクルの所有権は Titan に帰属します。アダプターを直接構築する呼び出し元は、自身でそのライフサイクルを呼び出す必要があります。

### S3 宛先の固定 {#pinning-an-s3-destination}

周囲のデフォルト AWS エンドポイントや変更されたランタイム設定ではなく、レビュー済みの特定のバケットとエンドポイントをストレージ操作の対象とする必要がある場合は、独立した信頼できるプランから読み込んだ `S3Destination`（`endpoint`、`bucket`、`region`、`forcePathStyle`）を固定します。

- `S3Adapter.createVerified(config, logger, expected)` は新しいアダプターを初期化し、ネットワーク呼び出しを行わずにアクティブルートを検証します。検証に失敗した場合はアダプターを破棄します（`onDestroy()` の呼び出し責務は引き続き呼び出し元にあります）。
- DI で注入されたアダプターでは、`storage instanceof S3Adapter` で型を絞り込み、初期化後に `storage.assertDestination(expected)` を呼び出します。
- `endpoint` は、認証情報を含まない明示的な HTTP または HTTPS オリジン（userinfo、パスプレフィックス、クエリ文字列、フラグメントなし）である必要があります。`bucket`、`region`（デフォルトは `'us-east-1'`）、および `forcePathStyle`（デフォルトは `true`）は完全に一致している必要があります。
- 一度固定されると、ミドルウェアはすべての SDK ディスパッチ前（**リトライ**、`getSignedUrl()`、およびキャッシュされた使用量を返す前の `getStorageInfo()` を含む）に、現在の設定と解決された HTTP リクエスト（`protocol`、`hostname`、`port`、およびバケットパスプレフィックス）の両方を検証します。さらに、単一試行の `put(..., { singleAttempt: true })`、`head()`、`get()`、`deleteVersionOnce()`、および `scanPrefix()` では、固定されたアダプターは曖昧さのないオブジェクトキー（ドットセグメント、バックスラッシュ、制御文字を含まないこと）を強制し、トランスポート直前にシリアライズされた正確な HTTP メソッド、エスケープされたパス、`host`、クエリパラメータ、および `x-amz-copy-source` が存在しないことを検証したうえで、復帰時にもアクティブな固定状態を再確認します（これにより `putOnce` での重複ディスパッチを防止し、宛先のドリフトが発生した場合に遅延した `GET`/`HEAD` レスポンスを破棄します）。
- 宛先の不一致、無効なルート、または設定のドリフトが検出された場合、認証情報、URL、またはバケット名を漏洩させることなく、サニタイズされたエラー `S3 destination is unavailable or has changed` がスローされます。固定されたアダプターは再初期化を拒否するため（`onDestroy()` 後であっても `onInit()` は例外をスローします）、設定を変更したり認証情報をローテーションしたりした後は、新しい `S3Adapter` を構築してください。

固定機能は解決されたリクエストルートを想定されたプランと照合して検証するものであり、DNS 名やプロキシの背後に何があるかを特定したり、すでにディスパッチされたリクエストをキャンセルしたり、呼び出し元の認可を証明したりすることはできません。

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

`LocalAdapter.exists()` と `S3Adapter.exists()` はどちらも、オブジェクトが存在しない場合（ローカルでは `ENOENT`、S3 では HTTP 404 `NotFound` または `NoSuchKey`）に**のみ** `false` を返し、権限エラー（403）、安全でないパス、接続失敗、および曖昧なエラーはそのまま伝播させます。使用量の計算では、一見完全に見える部分的な合計値を返すのではなく、読み取り不可能なディレクトリがあると失敗します。永続データは、密閉されたアプリケーションおよび実行オーナーのランタイムの外部に保持してください。

## 操作 {#operations}

コピー時は、元のオブジェクトキーを S3 アダプターに渡します。`каталог/a b%20.png` のようなキーでは、スペースとリテラルの `%20` の両方が保持されます。コピーヘッダーのエンコードはアダプターが行います。

| 機能領域 | メソッド |
| --- | --- |
| オブジェクトのバイトデータとメタデータ | `put`、`get`、`head`、`exists` |
| 一覧取得とコピー | `list`、`copy` |
| 削除 | `delete`、キー単位の失敗を含む `deleteMany`、`deleteVersionOnce`（バージョニング有効な S3） |
| 一時的な配信 | `getSignedUrl` |
| マルチパートアップロード | `createMultipartUpload`、`uploadPart`、`listParts`、`completeMultipartUpload`、`abortMultipartUpload` |
| 使用状況 | `getStorageInfo`、`scanPrefix`（キャッシュされない上限付き S3 インベントリ） |

`put` は Node の `Readable` または `Buffer` と `PutOptions` を受け取ります。`get` はコンテンツメタデータ付きのストリームを返し、バイト範囲指定および条件付き読み取りをサポートします。`list` は継続トークンを使用し、プレフィックスをグループ化できます。コピーおよびアップロードの結果には ETag が含まれ、バックエンドのバージョン ID が含まれる場合もありますが、省略可能な結果フィールドからバージョニングの有無を推測しないでください。

| オプションコントラクト | フィールド |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`S3Adapter` と `LocalAdapter` の両方で、`get(key, { signal })` および `head(key, { signal })` は `AbortSignal` を受け付けます。中断すると、保留中の SDK またはファイルシステムリクエストがキャンセルされ、まだ取得されていない S3 ストリームがヘッダー受信中に破棄され、返されたストリーム（バイト範囲読み取りを含む）が停止します。

`S3Adapter` は `getStorageInfo()` の結果を `60_000` ms（`STORAGE_INFO_CACHE_TTL`）キャッシュし、呼び出し元をまたぐ同時実行中のコールドバケットスキャンを統合します（完全な走査が完了した場合にのみキャッシュを登録し、シャローコピーを返し、`onDestroy()` または再初期化時に実行中のスキャンを中断します）。また、`list()`、`listParts()`、`getStorageInfo()` で欠落・空白・循環・進行しない S3 ページネーショントークンを拒否し、`list()` エントリでは `contentType: ''` を返します（保存されたコンテンツタイプを取得するには `head()` を使用してください）。初期化済みの `S3Adapter` 上のインスタンスメソッド `storage.getReadMetrics(): S3ReadMetrics` を使用すると、S3 読み取りトランスポートカウンターと HTTP エージェントソケットキューを確認できます（`GET`/`HEAD`/`LIST` 用の数値 `S3ReadCounters` と `pool: { active, idle, queued }` を公開し、`ListParts` やキャンセルされた待機中のリクエストは除外され、キー・バケット・エンドポイント・ヘッダーは含まれません。`onInit()` の前に呼び出すと例外をスローします）。`LocalAdapter` では、`put()` が MD5 ETag を計算し、`checksumSHA256`、`contentLength`、`singleAttempt` を無視します。`get()` は条件不一致時に `new Error('Not Modified')` をスローします。`list()` は `maxKeys` のデフォルトを `1000` とし（無効な値では `RangeError` をスローします）、`uploadPart()` は `partNumber` が `1..10000` の範囲内であることを検証します。また、`getSignedUrl()` は `?expires=<ms>` を含むプレースホルダーのローカル `file` URI を返します。

### 単一試行 S3 アップロード {#single-attempt-s3-uploads}

容量制御されたジョブやべき等性が追跡されるジョブに属するアップロードで、S3 SDK に `PutObject` を自動リトライさせてはならない場合は、`PutOptions` に `singleAttempt: true` を渡します。アダプターは通常の PUT、読み取り、コピー、マルチパートアップロード、または並行する呼び出し元に影響を与えることなく、分離されたクライアント（`maxAttempts: 1`、`followRegionRedirects: false`）経由でそのリクエストを送信します。

- **送信前のエラーまたは明示的な拒否**はそのまま伝播します。これには、ワイヤ送信前の検証・署名・ピン留めされた送信先に関する失敗、HTTP `3xx`（リダイレクトに追従しない `301`/`307` を含む）、`408` を除く明示的な `4xx`、HTTP `507`、および `XMinioStorageFull` が含まれます。
- **送信後の曖昧な失敗**（接続切断、`408`、`507`/`XMinioStorageFull` 以外の `5xx`）では、`S3PutOutcomeUnknownError` がスローされます（`code: 'S3_PUT_OUTCOME_UNKNOWN'`、`cause` は保持され、`error.key` はオブジェクトキーを返す一方で `error.message` と JSON シリアライズからは除外されます）。
- `singleAttempt: true` の成功時に **ETag が欠落または空白**の場合は、`S3PutAcknowledgementError`（`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`、`S3PutOutcomeUnknownError` ではありません）がスローされます。通常の PUT では既存の `{ etag }` を返す動作が維持されます。

送信前に一意のオブジェクトキー、操作 ID、および期待されるダイジェストを記録し、結果が不確定な場合は同じアダプター上の `head(key)` と `get(key)` で突合してください。また、アップロードエラーや後続の読み取りをアプリケーションコミットの証明として扱うのではなく、永続化されたアプリケーション側の証跡に依拠してください。`singleAttempt` は SDK のリトライのみを制限するものであり、呼び出し元の再送やプロキシのリトライを防ぐものではありません。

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

### 単一試行バージョン削除（`deleteVersionOnce`） {#single-attempt-version-deletion}

ピン留めされたバージョニング有効の S3 バケットでは、`storage.deleteVersionOnce(expected, key, versionId)` を呼び出して、確認済みのイミュータブルなオブジェクトバージョン 1 つを、分離された単一試行クライアント（`maxAttempts: 1`、`followRegionRedirects: false`）経由で削除します。

- 空・空白・非印字文字・長すぎる（`> 1024`）`versionId`、リテラルの `'null'`/`'undefined'`/`'*'`（大文字・小文字を区別しない）、または曖昧な `key`（ドットセグメント、バックスラッシュ、制御文字、`> 1024` UTF-8 バイト、無効な Unicode）の場合は、**送信前に拒否**されます（`Invalid S3 version deletion target`）。
- アクティブなピンに対して `expected` を検証し、トランスポート直前にシリアライズされた正確な `DELETE` メソッド、ホスト、エスケープ済みパス、および `versionId` クエリ（`x-id=DeleteObject` 以外の余分なクエリパラメータを拒否）を確認し、戻り時にもアクティブなピンを再確認します。
- HTTP `204` かつ `VersionId === versionId` が一致し、`!DeleteMarker` である場合に**のみ** `{ versionId }` で解決されます。それ以外の送信後ステータス、レシートの欠落や不一致、送信先ドリフト、またはトランスポート失敗は `S3DeleteVersionOutcomeUnknownError`（`code: 'S3_DELETE_VERSION_OUTCOME_UNKNOWN'`）をスローします。盲目的にリトライしたり、キーのみの `delete()` にフォールバックしたりせず、クォータを解放する前に正確な `(key, versionId)` を突合してください。

### 上限付きプレフィックスインベントリ（`scanPrefix`） {#bounded-prefix-inventory}

稼働中の S3 の状態に対するクォータ突合を行うには、ピン留めされた `S3Adapter` 上で `storage.scanPrefix(expected, prefix, { signal, maxPages })` を呼び出します。`getStorageInfo()` とは異なり、`scanPrefix` は 60 秒間の使用状況キャッシュには一切参加しません。

- 空でなく整形式の `prefix`（`<= 1024` UTF-8 バイト）と安全な整数 `maxPages >= 1`（`Invalid S3 prefix scan bounds`）を検証し、すべてのページでシリアライズされた正確な `ListObjectsV2` `GET` リクエスト（`list-type=2`、`max-keys=1000`、`prefix`、`continuation-token`、`delimiter` や余分なパラメータなし）を検証します。
- HTTP `200`（`$metadata.httpStatusCode === 200`、部分的な応答である `206` などは拒否）を強制し、ストレージクォータを確定する前に部分的な一覧や下限付きの一覧が空のプレフィックスを誤って証明しないよう、空でない `StartAfter` または `Delimiter` を含む応答を拒否します。さらに、厳格な UTF-8 バイト順のキー順序を強制し、欠落・負値・安全でないサイズ、`CommonPrefixes`、重複キー、または不完全・上限超過のページネーション（`Incomplete or inconsistent S3 prefix page`、`Invalid S3 prefix object`、`Unordered S3 prefix objects`、`S3 prefix scan exceeded its page limit`）では明示的に失敗し、最終ページが検証された後にのみ `{ usedBytes, objectCount }` を返します。

### 一括削除レシート {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` は事前に `keys` のスナップショットを取得して重複を排除し（呼び出し後に入力配列を変更しても影響はなく、リテラルなキー表記がそのまま保持されます）、バッチを送信する前にすべてのエントリが空でない文字列であることを検証します（`Invalid S3 deletion key`）。キーは `1_000` キーごとのバッチ（`S3_DELETE_BATCH`、`Quiet: false`）で送信され、各バッチで要求されたすべてのキーは、一致する表記で `Deleted` と `Errors` 全体にわたって**ちょうど 1 回**現れる必要があります。

- 欠落したキーがある場合は `Incomplete S3 deletion result` で拒否されます。
- 空白、重複、矛盾（`Deleted` と `Errors` の両方に含まれる）、または無関係なキーがある場合は `Unexpected or repeated S3 deletion result` で拒否されます。
- キーごとのエラーは `Message || Code || 'Deletion failed'` にフォールバックします。

拒否が発生すると、それ以降のバッチが送信される前に直ちに停止します。それより前のバッチでオブジェクトがすでに削除されている可能性があるため、呼び出し元は拒否時に前のキーを突合する必要があり、Promise が解決された場合でも必ず `errors` を確認する必要があります。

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

### マルチパートアップロードフロー {#multipart-upload-flow}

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

ローカルストレージでは、サービスに対してルートディレクトリへの排他的な書き込みアクセス権を付与してください。オブジェクト操作は、ルート外へエスケープするパスおよびルート配下のシンボリックリンクを拒否します。`.uploads` ディレクトリと `.meta.json` サイドカーファイルはアダプターの管理対象です。一覧取得カーソルは、それを発行したプレフィックスとデリミタに紐づきます。1 ページには、オブジェクトとグループ化されたプレフィックスの両方が `maxKeys` に対してカウントされます。

マルチパートアップロード ID は、元のオブジェクトキーに紐づけられます。確定処理では、指定されたパート番号と ETag を検証し、内容を置き換える前に同じファイルシステム上でオブジェクトを組み立てます。不正なパートレシートがあった場合でも、以前の内容は利用可能なまま残り、アップロード済みパートもリトライ可能な状態に保たれます。

マルチパートアップロードを完了する前に、`listParts` を使用してバックエンドが保持する正規のパート番号と ETag を取得してください。ローカルのマルチパート管理情報はメモリ上に保持され、プロセスの再起動時に失われます。この制約を許容できない場合は、永続的なバックエンドを使用してください。また、ローカルアダプターの署名付き URL の動作には、アプリケーション側の HTTP 配信ルートが必要です。S3 の使用状況レポートはキャッシュされるため、アトミックなクォータゲートとしては機能しません。

## アプリケーション境界 {#application-boundary}

アダプターを呼び出す前に、許可されたオブジェクトキーを解決してください。リソースの所有権、アクセスポリシー、アップロード制限、およびトランザクションを伴うメタデータ変更は、アプリケーションサービスで強制します。ストレージ操作の成功のみから認可を導き出してはなりません。部分的な削除エラーは、クリーンアップジョブから参照できる状態を維持する必要があります。

エクスポートされるすべての型については、[コンポジション境界](../../foundations/composition.md)、[共有アクセスポリシー](../../auth/access-policy.md)、および [API インデックス](../../reference/api-index.mdx) を参照してください。

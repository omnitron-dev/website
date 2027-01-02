---
id: "ja/titan/modules/storage"
slug: "/ja/docs/titan/modules/storage"
title: "titan-storage モジュール"
description: "単一のストリーミングアダプター契約で統一されたローカルおよび S3 オブジェクトストレージ。"
locale: "ja"
canonicalId: "titan/modules/storage"
canonicalSha256: "ea6e54161bc7641f"
---

# titan-storage モジュール {#titan-storage}

`@omnitron-dev/titan-storage` は、`StorageAdapter`、`LocalAdapter`、`S3Adapter`、`S3Destination`、`S3PutOutcomeUnknownError`、`S3PutAcknowledgementError`、`S3DeleteVersionOutcomeUnknownError`、`StorageModule`、および `STORAGE_ADAPTER` インジェクショントークンを提供します。オブジェクトのバイトデータとアダプターのライフサイクルを管理します。アカウントレコード、認可、テナント、クォータ、共有リンク、およびアプリケーションメタデータは引き続きアプリケーションコード側の責務となります。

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

このモジュールは `StorageModule.forRoot({ backend: 's3' | 'local' })`（`forRootAsync` および `isGlobal` オプションはありません）を提供し、Titan の設定およびロガーの依存関係を使用して、選択された 1 つのアダプターを登録します。現在、このパッケージには S3 SDK の依存関係が含まれています。ローカルバックエンドを選択すると S3 クライアントの初期化は回避されますが、インストールからそれらのパッケージが除外されるわけではありません。どちらのアダプターも同じサーバーサイドのストリーミングインターフェースを実装しており、これはブラウザー用のアップロードクライアントではありません。

## 設定とライフサイクル {#configuration-and-lifecycle}

| バックエンド | 設定 |
| --- | --- |
| ローカル | `storage.local.basePath`（デフォルトは `./data/storage`） |
| S3 | `storage.s3`: `bucket`、`accessKeyId`、`secretAccessKey`。オプションとして `endpoint`、`region`（`'us-east-1'`）、`forcePathStyle`（`true`）、`maxSockets`（`200`）、`connectionTimeout`（`5000`）、`socketTimeout`（`30000`） |

`storage.s3` が存在しない場合、S3 は環境変数から `S3_ENDPOINT`、`S3_ACCESS_KEY`、`S3_SECRET_KEY`、および `S3_BUCKET` を読み取ります。これら 4 つの変数はすべて設定されている必要があり、欠けている場合は初期化時に例外がスローされます。認証情報はランタイム設定を通じて渡してください。ローカルの初期化では、ファイルを作成することなく、設定されたパスをアプリケーションの作業ディレクトリに対して解決します。最初のストレージ操作時にルートディレクトリの作成と検証が行われ、並行する操作はこの処理を共有します。そのため、別のプロバイダーがアプリケーションにサービスを提供している場合、未使用のローカルアダプターはファイルシステムに変更を加えません。初期化に失敗すると、待機中のすべての呼び出し元にその失敗が伝播され、ストレージの問題を修復した後に再試行できます。

S3 の初期化では、1 つの HTTP ソケットプールを共有する 2 つの SDK クライアント（標準のリトライ用クライアントと、`singleAttempt: true` での書き込み用の単一試行専用クライアント）が作成され、バケット名やエンドポイント値はログに出力されません。`toJSON()` は `{ backend: 's3' }` を返すため、アダプターをシリアライズしても設定、認証情報、またはクライアントが漏洩することはありません。`onDestroy()` は両方のクライアントを破棄し、アクティブな宛先をクリアします。アダプターがモジュールプロバイダーとして登録されている場合、ライフサイクルの所有権は Titan にあります。アダプターを直接構築する呼び出し元は、自身でライフサイクルメソッドを呼び出す必要があります。

### S3 宛先の固定（ピン留め） {#pinning-an-s3-destination}

ストレージ操作において、環境固有の AWS エンドポイントや変更されたランタイム設定ではなく、レビュー済みの単一のバケットおよびエンドポイントを必ず対象とする必要がある場合は、独立した信頼できる計画から読み込まれた `S3Destination`（`endpoint`、`bucket`、`region`、`forcePathStyle`）をピン留めします。

- `S3Adapter.createVerified(config, logger, expected)` は新しいアダプターを初期化し、ネットワーク呼び出しを行わずにアクティブなルートを検証します。検証に失敗した場合はアダプターを破棄します（成功時の `onDestroy()` の所有権は引き続き呼び出し側にあります）。
- DI で注入されたアダプターの場合は、`storage instanceof S3Adapter` で型を絞り込み、初期化後に `storage.assertDestination(expected)` を呼び出します。
- `endpoint` は、認証情報を含まない明示的な HTTP または HTTPS オリジン（ユーザー情報、パスプレフィックス、クエリ文字列、フラグメントなし）である必要があります。`bucket`、`region`（デフォルトは `'us-east-1'`）、および `forcePathStyle`（デフォルトは `true`）は厳密に一致する必要があります。
- 一度ピン留めされると、ミドルウェアは**リトライ**、`getSignedUrl()`、および `getStorageInfo()`（キャッシュされた使用量を返す前であっても）を含むすべての SDK ディスパッチの前に、現在の設定と解決された HTTP リクエスト（`protocol`、`hostname`、`port`、およびバケットパスプレフィックス）の両方を検証します。単一試行の `put(..., { singleAttempt: true })`、`head()`、`get()`、`deleteVersionOnce()`、および `scanPrefix()` では、ピン留めされたアダプターはさらに曖昧さのないオブジェクトキー（ドットセグメント、バックスラッシュ、制御文字を含まないこと）を強制し、トランスポート直前にシリアライズされた正確な HTTP メソッド、エスケープ済みパス、`host`、クエリパラメーター、および `x-amz-copy-source` が存在しないことを検証し、返却時にアクティブなピン留めを再確認します（`putOnce` での重複ディスパッチを防止し、宛先のドリフトが発生した場合には遅延した `GET`/`HEAD` レスポンスを破棄します）。
- 宛先の不一致、無効なルート、または設定のドリフトが検出された場合、認証情報、URL、バケット名を漏洩することなく、サニタイズされたエラー `S3 destination is unavailable or has changed` がスローされます。ピン留めされたアダプターは再初期化を拒否します（`onDestroy()` の後であっても `onInit()` は例外をスローします）。設定の変更や認証情報のローテーションを行った後は、新しい `S3Adapter` を構築してください。

ピン留めは、解決されたリクエストルートを期待される計画と照合して検証するものであり、DNS 名やプロキシの背後に何があるかを特定したり、すでにディスパッチされたリクエストをキャンセルしたり、呼び出し元の認可を証明したりすることはできません。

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

`LocalAdapter.exists()` と `S3Adapter.exists()` はどちらも、オブジェクトが存在しない場合（ローカルでは `ENOENT`、S3 では HTTP 404 `NotFound` または `NoSuchKey`）に**のみ** `false` を返し、権限エラー（403）、安全でないパス、接続障害、および曖昧なエラーはそのまま伝播させます。使用量計算では、一見完全に見える部分的な合計値を返すのではなく、読み取り不可能なディレクトリがあった場合に失敗します。永続データは、封印されたアプリケーションおよび実行オーナーのランタイムの外部に保持してください。

## 操作 {#operations}

コピー時には元のオブジェクトキーを S3 アダプターに渡します。`каталог/a b%20.png` のようなキーは、スペースとリテラルな `%20` の両方を保持します。アダプターがコピーヘッダーをエンコードします。

| サーフェス | メソッド |
| --- | --- |
| オブジェクトのバイトデータとメタデータ | `put`, `get`, `head`, `exists` |
| 一覧取得とコピー | `list`, `copy` |
| 削除 | `delete`, キー単位の失敗情報を含む `deleteMany`, `deleteVersionOnce` (バージョニング有効 S3) |
| 一時配信 | `getSignedUrl` |
| マルチパートアップロード | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| 使用量 | `getStorageInfo`, `scanPrefix` (キャッシュされない境界付き S3 インベントリ) |

`put` は Node の `Readable` または `Buffer` と `PutOptions` を受け取り、`get` はコンテンツメタデータ付きのストリームを返してバイト範囲および条件付き読み取りをサポートします。`list` は継続トークンを使用し、プレフィックスをグループ化できます。コピーおよびアップロードの結果には ETag が含まれ、バックエンドのバージョン ID が含まれる場合もあります。オプショナルな結果フィールドからバージョニングの有無を推測しないでください。

| オプション契約 | フィールド |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` および `head(key, { signal })` は、`S3Adapter` と `LocalAdapter` の両方で `AbortSignal` を受け付けます。中断すると、保留中の SDK またはファイルシステムのリクエストがキャンセルされ、ヘッダー受信途中の未取得の S3 ストリームが破棄され、返却されたストリーム（バイト範囲の読み取りを含む）が停止します。

`S3Adapter` は `getStorageInfo()` の結果を `60_000` ms（`STORAGE_INFO_CACHE_TTL`）キャッシュし、呼び出し元をまたいだ同時コールドバケットスキャンを統合します（完全な走査が完了した場合のみキャッシュを更新し、シャローコピーを返し、`onDestroy()` または再初期化時にアクティブなスキャンを中断します）。また、`list()`、`listParts()`、`getStorageInfo()` において欠落、空白、循環、または進行しない S3 ページネーショントークンを拒否し、`list()` のエントリには `contentType: ''` を返します（保存されている Content-Type には `head()` を使用してください）。初期化済みの `S3Adapter` のインスタンスメソッド `storage.getReadMetrics(): S3ReadMetrics` を介して S3 読み取りトランスポートカウンターと HTTP エージェントソケットキューを検査できます（`GET`/`HEAD`/`LIST` の数値 `S3ReadCounters` と `pool: { active, idle, queued }` を公開し、`ListParts` やキャンセルされたウェイターは除外され、キー・バケット・エンドポイント・ヘッダーは含まれません。`onInit()` より前に呼び出すと例外をスローします）。`LocalAdapter` では、`put()` は MD5 ETag を計算し、`checksumSHA256`、`contentLength`、`singleAttempt` を無視します。`get()` は条件不一致時に `new Error('Not Modified')` をスローします。`list()` は `maxKeys` のデフォルトを `1000` とし（無効な値では `RangeError` をスローします）、`uploadPart()` は `partNumber` が `1..10000` の範囲にあるかを検証します。また、`getSignedUrl()` は `?expires=<ms>` を含むプレースホルダーのローカル `file` URI を返します。

### 単一試行 S3 アップロード {#single-attempt-s3-uploads}

アップロードが容量制御またはべき等性追跡の対象となるジョブに属しており、S3 SDK が `PutObject` を自動的にリトライしてはならない場合は、`PutOptions` に `singleAttempt: true` を渡します。アダプターは、通常の PUT、読み取り、コピー、マルチパートアップロード、または並行する呼び出し元に影響を与えることなく、分離されたクライアント（`maxAttempts: 1`、`followRegionRedirects: false`）を通じてそのリクエストを送信します。

- **送出前または明示的な拒否**はそのまま伝播されます。これには、ワイヤ送出前の検証・署名・ピン留め先の失敗、HTTP `3xx`（リダイレクトを追従しない `301`/`307` を含む）、`408` を除く明示的な `4xx`、HTTP `507`、および `XMinioStorageFull` が含まれます。
- **送出後の曖昧な失敗**（接続切断、`408`、`507`/`XMinioStorageFull` 以外の `5xx`）では、`S3PutOutcomeUnknownError` がスローされます（`code: 'S3_PUT_OUTCOME_UNKNOWN'`、`cause` は保持され、`error.key` はオブジェクトキーを返す一方で、`error.message` および JSON シリアライズからは除外されます）。
- `singleAttempt: true` の成功時に **ETag が欠落または空白**である場合は、`S3PutAcknowledgementError`（`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`、`S3PutOutcomeUnknownError` ではない）がスローされます。通常の PUT では既存の `{ etag }` 戻り値動作が維持されます。

送出前に一意のオブジェクトキー、操作 ID、および期待されるダイジェストを記録し、同じアダプター上の `head(key)` および `get(key)` で不確定な結果を照合してください。また、アップロードエラーや後続の読み取りをアプリケーションコミットの証明として扱うのではなく、永続化されたアプリケーション側の証跡に依拠してください。`singleAttempt` は SDK のリトライのみを制限するものであり、呼び出し元のリプレイやプロキシのリトライを防ぐものではありません。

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

ピン留めされたバージョニング有効の S3 バケットでは、`storage.deleteVersionOnce(expected, key, versionId)` を呼び出して、分離された単一試行クライアント（`maxAttempts: 1`、`followRegionRedirects: false`）経由で、精査済みの不変オブジェクトバージョンを 1 つ削除します。

- 空・空白のみ・非印字文字・過長（`> 1024`）の `versionId`、リテラルの `'null'`/`'undefined'`/`'*'`（大文字・小文字を区別しない）、または曖昧な `key`（ドットセグメント、バックスラッシュ、制御文字、`> 1024` UTF-8 バイト、無効な Unicode）の場合は、**送出前に**拒否されます（`Invalid S3 version deletion target`）。
- トランスポートの直前に、アクティブなピンに対して `expected` を検証し、シリアライズされた正確な `DELETE` メソッド、ホスト、エスケープされたパス、および `versionId` クエリ（`x-id=DeleteObject` 以外の余分なクエリパラメーターを拒否）を確認し、戻り時にアクティブなピンを再確認します。
- `VersionId === versionId` かつ `!DeleteMarker` を満たす HTTP `204` の場合に**のみ** `{ versionId }` で解決されます。それ以外の送出後ステータス、受領情報の欠落・不一致、宛先ドリフト、またはトランスポート障害では `S3DeleteVersionOutcomeUnknownError`（`code: 'S3_DELETE_VERSION_OUTCOME_UNKNOWN'`）がスローされます。盲目的にリトライしたり、キーのみの `delete()` にフォールバックしたりしないでください。クォータを解放する前に正確な `(key, versionId)` を照合してください。

### 境界付きプレフィックスインベントリ（`scanPrefix`） {#bounded-prefix-inventory}

ライブの S3 状態に対するクォータ照合には、ピン留めされた `S3Adapter` 上で `storage.scanPrefix(expected, prefix, { signal, maxPages })` を呼び出します。`getStorageInfo()` とは異なり、`scanPrefix` は 60 秒間の使用量キャッシュには一切参加しません。

- 空でなく整形式の `prefix`（`<= 1024` UTF-8 バイト）および安全な整数 `maxPages >= 1` を検証し（`Invalid S3 prefix scan bounds`）、すべてのページでシリアライズされた正確な `ListObjectsV2` `GET` リクエスト（`list-type=2`、`max-keys=1000`、`prefix`、`continuation-token`、`delimiter` や余分なパラメーターなし）を確認します。
- 厳密な UTF-8 バイトキー順序を強制し、欠落・負値・安全でないサイズ、`CommonPrefixes`、重複キー、または不完全・超過したページネーション（`Incomplete or inconsistent S3 prefix page`、`Invalid S3 prefix object`、`Unordered S3 prefix objects`、`S3 prefix scan exceeded its page limit`）で明示的に失敗し、最終ページが検証された後にのみ `{ usedBytes, objectCount }` を返します。

### 一括削除の受領確認 {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` は、事前に `keys` のスナップショットを取得して重複を排除し（呼び出し後に元の入力配列を変更しても影響はなく、正確なリテラルキー表記が保持されます）、バッチを送信する前にすべてのエントリが空でない文字列であることを検証します（`Invalid S3 deletion key`）。キーは `1_000` キー単位のバッチ（`S3_DELETE_BATCH`、`Quiet: false`）で送信され、各バッチでリクエストされたすべてのキーは、一致する表記で `Deleted` と `Errors` 全体にわたって**ちょうど 1 回**出現しなければなりません。

- キーが欠落している場合は `Incomplete S3 deletion result` で拒否されます。
- 空白、重複、矛盾（`Deleted` と `Errors` の両方に存在）、または無関係なキーがある場合は `Unexpected or repeated S3 deletion result` で拒否されます。
- キーごとのエラーは `Message || Code || 'Deletion failed'` にフォールバックします。

拒否が発生すると、後続のバッチを送信する前に直ちに停止します。先行するバッチによってすでにオブジェクトが削除されている可能性があるため、呼び出し元は拒否時に先行キーを照合し、Promise が解決された場合でも常に `errors` を検査する必要があります。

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

ローカルストレージでは、サービスにルートディレクトリへの排他的な書き込みアクセス権を与えてください。オブジェクト操作は、ルート外へ脱出するパスおよびルート配下のシンボリックリンクを拒否します。`.uploads` ディレクトリと `.meta.json` サイドカーファイルはアダプターの所有物です。リストカーソルは、それを発行したプレフィックスとデリミタに紐づきます。1 ページでは、オブジェクトとグループ化されたプレフィックスの両方が `maxKeys` にカウントされます。

マルチパートアップロード ID は、元のオブジェクトキーにバインドされます。ファイナライズ処理では、指定されたパート番号と ETag を検証し、内容を置き換える前に同じファイルシステム上でオブジェクトを組み立てます。不正なパート受領情報があった場合でも、以前の内容は利用可能なまま残り、アップロード済みのパートはリトライ可能な状態で保持されます。

マルチパートアップロードを完了する前に、`listParts` を使用してバックエンドから正式なパート番号と ETag を取得してください。ローカルでのマルチパート管理情報はメモリ上に保持されるため、プロセス再起動時に失われます。その制約が許容できない場合は、永続化可能なバックエンドを使用してください。また、ローカルアダプターの署名付き URL の動作には、アプリケーション側の HTTP 配信ルートが必要です。S3 の使用量レポートはキャッシュされるため、アトミックなクォータゲートとしては機能しません。

## アプリケーション境界 {#application-boundary}

アダプターを呼び出す前に、許可されたオブジェクトキーを解決してください。リソースの所有権、アクセスポリシー、アップロード制限、およびトランザクションを伴うメタデータ変更は、アプリケーションサービス側で強制してください。ストレージ操作が成功したことだけから認可を導き出してはなりません。部分的な削除エラーは、クリーンアップジョブから引き続き可視である必要があります。

エクスポートされる完全な型については、[コンポジション境界](../../foundations/composition.md)、[共有アクセスポリシー](../../auth/access-policy.md)、および [API インデックス](../../reference/api-index.mdx) を参照してください。

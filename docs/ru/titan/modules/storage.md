---
id: "ru/titan/modules/storage"
slug: "/ru/docs/titan/modules/storage"
title: "Модуль хранилища titan-storage"
description: "Локальное объектное хранилище и S3 за единым контрактом потокового адаптера."
locale: "ru"
canonicalId: "titan/modules/storage"
canonicalSha256: "080af754aee4f108"
---

# Модуль хранилища titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` предоставляет `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `S3Destination`, `S3PutOutcomeUnknownError`,
`S3PutAcknowledgementError`, `S3DeleteVersionOutcomeUnknownError`,
`StorageModule` и токен внедрения `STORAGE_ADAPTER`. Модуль отвечает за байты
объектов и жизненный цикл адаптера. Учётные записи, авторизация, тенанты,
квоты, ссылки для общего доступа и метаданные приложения остаются в коде
приложения.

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

Модуль предоставляет `StorageModule.forRoot({ backend: 's3' | 'local' })` (без
опций `forRootAsync` или `isGlobal`) и регистрирует один выбранный адаптер,
используя зависимости конфигурации и логгера Titan. В настоящее время пакет
включает зависимости S3 SDK; выбор локального бэкенда позволяет избежать
инициализации клиента S3, но не удаляет эти пакеты из установки. Оба адаптера
реализуют один и тот же серверный потоковый интерфейс; это не клиент загрузки
для браузера.

## Конфигурация и жизненный цикл {#configuration-and-lifecycle}

| Бэкенд | Конфигурация |
| --- | --- |
| Local | `storage.local.basePath`; по умолчанию `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; необязательные `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Если `storage.s3` отсутствует, S3 считывает `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` и `S3_BUCKET` из окружения — должны быть заданы все четыре
переменные, иначе инициализация выбросит исключение. Передавайте учётные данные
через конфигурацию времени выполнения. Локальная инициализация разрешает
настроенный путь относительно рабочего каталога приложения без создания файлов.
Первая операция с хранилищем создаёт и проверяет корневой каталог; конкурентные
операции совместно используют этот результат. Поэтому неиспользуемый локальный
адаптер не затрагивает файловую систему, если приложение обслуживается другим
провайдером. Ошибка инициализации доходит до каждого ожидающего вызывающего
кода, и инициализацию можно повторить после устранения проблемы с хранилищем.

При инициализации S3 создаются два клиента SDK, разделяющих один пул
HTTP-сокетов — стандартный клиент с повторными попытками и выделенный клиент с
одной попыткой для записей с `singleAttempt: true` — и не логируются значения
бакета или эндпоинта. `toJSON()` возвращает `{ backend: 's3' }`, поэтому
сериализация адаптера не может привести к утечке конфигурации, учётных данных
или клиентов. `onDestroy()` уничтожает оба клиента и очищает активное
назначение. Управление жизненным циклом принадлежит Titan, когда адаптер
зарегистрирован как провайдер модуля. Вызывающий код, создающий адаптер
напрямую, должен управлять его жизненным циклом самостоятельно.

### Закрепление назначения S3 {#pinning-an-s3-destination}

Когда операции с хранилищем должны обращаться строго к одному проверенному
бакету и эндпоинту — и никогда к внешнему эндпоинту AWS из окружения или
изменённой конфигурации времени выполнения — закрепите `S3Destination`
(`endpoint`, `bucket`, `region`, `forcePathStyle`), загруженный из независимого
доверенного плана:

- `S3Adapter.createVerified(config, logger, expected)` инициализирует новый
  адаптер и проверяет его активный маршрут без выполнения сетевых вызовов,
  уничтожая адаптер при сбое проверки (вызов `onDestroy()` по-прежнему остаётся
  ответственностью вызывающего кода).
- Для адаптера, внедрённого через DI, сузьте тип с помощью `storage instanceof
  S3Adapter` и вызовите `storage.assertDestination(expected)` после
  инициализации.
- `endpoint` должен представлять собой явный HTTP- или HTTPS-источник
  (origin) без учётных данных (без userinfo, префикса пути, строки запроса или
  фрагмента); `bucket`, `region` (по умолчанию `'us-east-1'`) и
  `forcePathStyle` (по умолчанию `true`) должны совпадать точно.
- После закрепления промежуточное ПО проверяет как текущую конфигурацию, так и
  разрешённый HTTP-запрос (`protocol`, `hostname`, `port` и префикс пути
  бакета) перед каждой отправкой через SDK — **включая повторные попытки**,
  `getSignedUrl()` и `getStorageInfo()` (даже до возврата кэшированного объёма
  использования). Для однопопыточного `put(..., { singleAttempt: true })`,
  `head()`, `get()`, `deleteVersionOnce()` и `scanPrefix()` закреплённый адаптер
  дополнительно требует однозначные ключи объектов (без сегментов с точками,
  обратных слэшей и управляющих символов), проверяет точный сериализованный
  HTTP-метод, экранированный путь, `host`, параметры запроса и отсутствие
  `x-amz-copy-source` непосредственно перед передачей в транспорт, а также
  повторно проверяет активное закрепление при возврате (предотвращая
  дублирующую отправку в `putOnce` и уничтожая запоздалые ответы `GET`/`HEAD`
  при дрейфе назначения).
- Любое несоответствие назначения, недопустимый маршрут или дрейф конфигурации
  выбрасывает очищенную от чувствительных данных ошибку `S3 destination is
  unavailable or has changed` без утечки учётных данных, URL или имён бакетов.
  Закреплённый адаптер отклоняет повторную инициализацию (`onInit()` выбрасывает
  исключение даже после `onDestroy()`); создавайте новый экземпляр `S3Adapter`
  после изменения настроек или ротации учётных данных.

Закрепление проверяет разрешённый маршрут запроса на соответствие вашему
ожидаемому плану; оно не может определить, что находится за DNS-именем или
прокси, отменить уже отправленный запрос или доказать авторизацию вызывающего
кода.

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

Как `LocalAdapter.exists()`, так и `S3Adapter.exists()` возвращают `false`
**только** при отсутствии объекта (`ENOENT` локально; HTTP 404 `NotFound` или
`NoSuchKey` в S3), позволяя ошибкам прав доступа (403), небезопасным путям,
сбоям соединения и неоднозначным ошибкам распространяться дальше. Подсчёт
использованного пространства завершается ошибкой при встрече с недоступными для
чтения каталогами вместо того, чтобы возвращать кажущуюся полной частичную
сумму. Храните постоянные данные вне запечатанных сред выполнения приложения и
владельца исполнения.

## Операции {#operations}

При копировании передавайте адаптеру S3 исходный ключ объекта. Такой ключ, как `каталог/a b%20.png`, сохраняет и пробел, и буквальную последовательность `%20`. Адаптер сам кодирует заголовок копирования.

| Область | Методы |
| --- | --- |
| Байты и метаданные объекта | `put`, `get`, `head`, `exists` |
| Листинг и копирование | `list`, `copy` |
| Удаление | `delete`, `deleteMany` с ошибками по отдельным ключам, `deleteVersionOnce` (S3 с версионированием) |
| Временная выдача | `getSignedUrl` |
| Составная загрузка | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Использование | `getStorageInfo`, `scanPrefix` (некэшируемая ограниченная инвентаризация S3) |

Метод `put` принимает поток Node `Readable` или `Buffer` и параметры `PutOptions`; `get` возвращает поток с метаданными содержимого и поддерживает диапазоны байтов и условное чтение. `list` использует токены продолжения и умеет группировать префиксы. Результаты копирования и загрузки содержат ETag и могут содержать идентификатор версии бэкенда. Не делайте вывод о наличии версионирования по опциональному полю в результате.

| Контракт параметров | Поля |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

Методы `get(key, { signal })` и `head(key, { signal })` принимают `AbortSignal` как в `S3Adapter`, так и в `LocalAdapter`: прерывание отменяет ожидающие запросы к SDK или файловой системе, уничтожает невостребованный поток S3 на этапе заголовков и останавливает возвращённый поток (включая чтение диапазонов байтов).

`S3Adapter` кэширует результаты `getStorageInfo()` на `60_000` мс (`STORAGE_INFO_CACHE_TTL`), объединяет одновременные холодные сканирования бакета между вызывающими сторонами (заполняя кэш только после полного обхода, возвращая поверхностные копии и прерывая активные сканирования при `onDestroy()` или повторной инициализации), отклоняет отсутствующие, пустые, циклические или не продвигающиеся вперёд токены пагинации S3 в `list()`, `listParts()` и `getStorageInfo()`, а также возвращает `contentType: ''` в записях `list()` (используйте `head()` для получения сохранённого типа содержимого). Счётчики транспорта чтения S3 и очереди сокетов HTTP-агента можно просматривать через метод экземпляра `storage.getReadMetrics(): S3ReadMetrics` на инициализированном `S3Adapter` (возвращает числовые счётчики `S3ReadCounters` для `GET`/`HEAD`/`LIST` и `pool: { active, idle, queued }`, исключая `ListParts` и отменённых ожидающих запросов, без ключей, бакетов, эндпоинтов и заголовков; выбрасывает исключение при вызове до `onInit()`). В `LocalAdapter` метод `put()` вычисляет MD5 ETag и игнорирует `checksumSHA256`, `contentLength` и `singleAttempt`; `get()` выбрасывает `new Error('Not Modified')` при несовпадении условия; `list()` по умолчанию задаёт `maxKeys` равным `1000` (выбрасывая `RangeError` при некорректных значениях); `uploadPart()` проверяет, что `partNumber` находится в диапазоне `1..10000`; а `getSignedUrl()` возвращает локальный URI-заглушку `file` с параметром `?expires=<ms>`.

### Однократная загрузка в S3 {#single-attempt-s3-uploads}

Передайте `singleAttempt: true` в `PutOptions`, когда загрузка относится к задаче с контролем ёмкости или отслеживанием идемпотентности и S3 SDK не должен автоматически повторять `PutObject`. Адаптер отправляет такой запрос через свой изолированный клиент (`maxAttempts: 1`, `followRegionRedirects: false`), не затрагивая обычные PUT-запросы, чтение, копирование, составные загрузки или параллельных вызывающих.

- **Отклонения до отправки или явные отказы** передаются без изменений: ошибки валидации, подписи или привязки назначения до отправки по сети, ответы HTTP `3xx` (включая `301`/`307` без перехода по перенаправлениям), явные `4xx`, кроме `408`, HTTP `507` и `XMinioStorageFull`.
- **Неоднозначные сбои после отправки** (разорванные соединения, `408`, ответы `5xx`, кроме `507`/`XMinioStorageFull`) выбрасывают `S3PutOutcomeUnknownError` (`code: 'S3_PUT_OUTCOME_UNKNOWN'`, с сохранением `cause`; `error.key` возвращает ключ объекта, но не включает его в `error.message` и JSON-сериализацию).
- **Отсутствующий или пустой ETag** при успешном ответе с `singleAttempt: true` выбрасывает `S3PutAcknowledgementError` (`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`, не является `S3PutOutcomeUnknownError`). Обычные PUT-запросы сохраняют прежнее поведение с возвратом `{ etag }`.

Зафиксируйте уникальный ключ объекта, идентификатор операции и ожидаемый дайджест до отправки, сверяйте неопределённые исходы с помощью `head(key)` и `get(key)` на том же адаптере и опирайтесь на долговременные подтверждения на уровне приложения, а не воспринимайте ошибку загрузки или последующее чтение как доказательство фиксации операции в приложении. Параметр `singleAttempt` ограничивает только повторные попытки SDK — он не предотвращает повторные вызовы со стороны вызывающего кода или повторы на уровне прокси.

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

### Однократное удаление версии (`deleteVersionOnce`) {#single-attempt-version-deletion}

Для привязанного бакета S3 с включённым версионированием вызывайте `storage.deleteVersionOnce(expected, key, versionId)`, чтобы удалить одну проверенную неизменяемую версию объекта через изолированный однократный клиент (`maxAttempts: 1`, `followRegionRedirects: false`):

- Отклоняет запрос **до отправки** (`Invalid S3 version deletion target`) при пустом, состоящем из пробелов, содержащем непечатаемые символы или слишком длинном (`> 1024`) `versionId`, литералах `'null'`/`'undefined'`/`'*'` (без учёта регистра) либо неоднозначном `key` (сегменты с точками, обратные слеши, управляющие символы, `> 1024` байт UTF-8, некорректный Unicode).
- Проверяет `expected` на соответствие активной привязке, непосредственно перед передачей по сети сверяет точный сериализованный метод `DELETE`, хост, экранированный путь и параметр запроса `versionId` (отклоняя лишние параметры запроса, кроме `x-id=DeleteObject`), а при получении ответа повторно проверяет активную привязку.
- Возвращает `{ versionId }` **только** при HTTP `204` с совпадающим `VersionId === versionId` и `!DeleteMarker`. Любой другой статус после отправки, отсутствующая или несовпадающая квитанция, смещение назначения или транспортный сбой выбрасывает `S3DeleteVersionOutcomeUnknownError` (`code: 'S3_DELETE_VERSION_OUTCOME_UNKNOWN'`). Никогда не повторяйте операцию вслепую и не переходите к удалению только по ключу `delete()`; перед освобождением квоты выполните сверку точной пары `(key, versionId)`.

### Ограниченная инвентаризация по префиксу (`scanPrefix`) {#bounded-prefix-inventory}

Для сверки квот с актуальным состоянием S3 вызывайте `storage.scanPrefix(expected, prefix, { signal, maxPages })` на привязанном `S3Adapter`. В отличие от `getStorageInfo()`, `scanPrefix` никогда не использует 60-секундный кэш сведений об использовании:

- Проверяет, что `prefix` не пустой и корректен (`<= 1024` байт UTF-8), а `maxPages >= 1` — безопасное целое число (`Invalid S3 prefix scan bounds`), и на каждой странице сверяет точный сериализованный `GET`-запрос `ListObjectsV2` (`list-type=2`, `max-keys=1000`, `prefix`, `continuation-token`, без `delimiter` и лишних параметров).
- Требует HTTP `200` (`$metadata.httpStatusCode === 200`, отклоняя частичные ответы вроде `206`), отклоняет ответы с непустыми `StartAfter` или `Delimiter`, чтобы частичные или ограниченные снизу списки не могли подтвердить пустоту префикса до расчёта квоты хранилища, проверяет строгий порядок ключей по байтам UTF-8 и явно завершается ошибкой при отсутствующих, отрицательных или небезопасных размерах, наличии `CommonPrefixes`, повторяющихся ключах либо неполной или превысившей лимит пагинации (`Incomplete or inconsistent S3 prefix page`, `Invalid S3 prefix object`, `Unordered S3 prefix objects`, `S3 prefix scan exceeded its page limit`), возвращая `{ usedBytes, objectCount }` только после проверки последней страницы.

### Квитанции массового удаления {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` заранее делает снимок и дедупликацию `keys` (изменение входного массива после вызова ни на что не влияет; точное буквальное написание ключей сохраняется) и проверяет, что каждый элемент является непустой строкой, прежде чем отправлять какой-либо пакет (`Invalid S3 deletion key`). Ключи отправляются пакетами по `1_000` ключей (`S3_DELETE_BATCH`, `Quiet: false`), и каждый запрошенный ключ в пакете должен присутствовать **ровно один раз** суммарно в `Deleted` и `Errors` с точным совпадением написания:

- Отсутствующие ключи отклоняются с ошибкой `Incomplete S3 deletion result`.
- Пустые, дублирующиеся, противоречивые (одновременно в `Deleted` и `Errors`) или посторонние ключи отклоняются с ошибкой `Unexpected or repeated S3 deletion result`.
- Ошибки по отдельным ключам в качестве запасного сообщения используют `Message || Code || 'Deletion failed'`.

Отклонение немедленно останавливает выполнение до отправки любого последующего пакета. Предыдущие пакеты уже могли удалить объекты, поэтому при отклонении вызывающий код должен сверить предыдущие ключи, а при успешном разрешении промиса всё равно проверить поле `errors`.

### Потоковое чтение/запись и подписанные URL {#streaming-and-signed-urls}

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

### Схема составной загрузки {#multipart-upload-flow}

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

Для локального хранилища предоставьте сервису монопольный доступ на запись к его корневому каталогу. Операции с объектами отклоняют пути, выходящие за пределы корня, а также символические ссылки внутри него. Каталог `.uploads` и сопутствующие файлы `.meta.json` принадлежат адаптеру. Курсор листинга привязан к префиксу и разделителю, с которыми он был получен. Страница учитывает в лимите `maxKeys` как объекты, так и сгруппированные префиксы.

Идентификатор составной загрузки привязан к исходному ключу объекта. Завершение загрузки проверяет переданные номера частей и ETag и собирает объект в той же файловой системе перед заменой его содержимого. Некорректная квитанция части оставляет предыдущее содержимое доступным, а загруженные части — готовыми к повторной попытке.

Используйте `listParts`, чтобы получить авторитетные номера частей и ETag от бэкенда перед завершением составной загрузки. Учёт составных загрузок в локальном адаптере хранится в памяти и теряется при перезапуске процесса; используйте отказоустойчивый бэкенд, если такое ограничение неприемлемо. Поведение подписанных URL локального адаптера также требует наличия HTTP-маршрута доставки в приложении. Отчётность об использовании S3 кэшируется и не является атомарным ограничителем квоты.

## Граница приложения {#application-boundary}

Определите разрешённый ключ объекта до вызова адаптера. Контроль владения ресурсом, политику доступа, лимиты загрузки и транзакционные изменения метаданных обеспечивайте в сервисах приложения. Никогда не выводите факт авторизации лишь из успешного выполнения операции в хранилище. Ошибки частичного удаления должны оставаться видимыми для фоновых задач очистки.

См. [границы композиции](../../foundations/composition.md), [общую политику доступа](../../auth/access-policy.md) и [справочник API](../../reference/api-index.mdx), где приведены все экспортируемые типы.

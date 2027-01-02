---
id: "ru/titan/modules/storage"
slug: "/ru/docs/titan/modules/storage"
title: "Модуль titan-storage"
description: "Локальное и S3-объектное хранилище за единым контрактом потокового адаптера."
locale: "ru"
canonicalId: "titan/modules/storage"
canonicalSha256: "ea6e54161bc7641f"
---

# Модуль titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` предоставляет `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `S3Destination`, `S3PutOutcomeUnknownError`,
`S3PutAcknowledgementError`, `S3DeleteVersionOutcomeUnknownError`,
`StorageModule` и токен внедрения `STORAGE_ADAPTER`. Он управляет байтами объектов
и жизненным циклом адаптера. Учётные записи, авторизация, тенанты, квоты, ссылки
доступа и метаданные приложения остаются в коде приложения.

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

Модуль предоставляет метод `StorageModule.forRoot({ backend: 's3' | 'local' })` (без
опций `forRootAsync` или `isGlobal`) и регистрирует один выбранный адаптер, используя
зависимости конфигурации и логгера Titan. В настоящее время пакет включает зависимости S3
SDK; выбор локального бэкенда позволяет избежать инициализации клиента S3,
но не удаляет эти пакеты из установки. Оба адаптера реализуют
один и тот же серверный потоковый интерфейс; это не браузерный клиент загрузки.

## Конфигурация и жизненный цикл {#configuration-and-lifecycle}

| Бэкенд | Конфигурация |
| --- | --- |
| Local | `storage.local.basePath`; по умолчанию `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; необязательные `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Если секция `storage.s3` отсутствует, S3 считывает `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` и `S3_BUCKET` из окружения — все четыре переменные должны
быть заданы, иначе инициализация завершится ошибкой. Передавайте учётные данные через
конфигурацию времени выполнения. Локальная инициализация разрешает настроенный путь относительно
рабочего каталога приложения без создания файлов. Первая операция с хранилищем
создаёт и проверяет корневой каталог; конкурентные операции разделяют эту работу.
Таким образом, неиспользуемый локальный адаптер не затрагивает файловую систему, если приложение
обслуживает другой провайдер. Ошибка инициализации передаётся каждому ожидающему
вызывающему коду и может быть повторена после устранения проблемы с хранилищем.

Инициализация S3 создаёт два клиента SDK, разделяющих один пул HTTP-сокетов:
стандартный клиент с повторными попытками и выделенный клиент с одной попыткой для
записей с `singleAttempt: true` — и не записывает в журнал значения бакета или эндпоинта.
Метод `toJSON()` возвращает `{ backend: 's3' }`, поэтому сериализация адаптера не может раскрыть
конфигурацию, учётные данные или клиенты. Метод `onDestroy()` уничтожает оба клиента и
очищает активное назначение. Когда адаптер зарегистрирован как провайдер модуля, управление жизненным циклом принадлежит Titan. Вызывающий код, создающий адаптер
напрямую, должен сам вызывать методы его жизненного цикла.

### Закрепление назначения S3 {#pinning-an-s3-destination}

Когда операции с хранилищем должны обращаться строго к одному проверенному бакету и эндпоинту — и никогда к
внешнему эндпоинту AWS из окружения или изменённой конфигурации времени выполнения — закрепите `S3Destination`
(`endpoint`, `bucket`, `region`, `forcePathStyle`), загруженный из независимого
доверенного плана:

- `S3Adapter.createVerified(config, logger, expected)` инициализирует новый
  адаптер и проверяет его активный маршрут без сетевых вызовов, уничтожая
  адаптер при неудачной проверке (вызов `onDestroy()` по-прежнему остаётся обязанностью вызывающего кода).
- Для адаптера, внедрённого через DI, сузьте тип через `storage instanceof S3Adapter` и вызовите
  `storage.assertDestination(expected)` после инициализации.
- `endpoint` должен быть явным HTTP- или HTTPS-origin без учётных данных (без
  userinfo, префикса пути, строки запроса или фрагмента); `bucket`, `region` (по умолчанию
  `'us-east-1'`) и `forcePathStyle` (по умолчанию `true`) должны совпадать точно.
- После закрепления промежуточное ПО проверяет как текущую конфигурацию, так и разрешённый
  HTTP-запрос (`protocol`, `hostname`, `port` и префикс пути бакета) перед
  каждой отправкой SDK — **включая повторные попытки**, `getSignedUrl()` и
  `getStorageInfo()` (даже до возврата кэшированных сведений об использовании). При однократной попытке
  `put(..., { singleAttempt: true })`, `head()`, `get()`, `deleteVersionOnce()`
  и `scanPrefix()` закреплённый адаптер дополнительно требует однозначных ключей
  объектов (без сегментов-точек, обратных слешей или управляющих символов), проверяет точный
  сериализованный HTTP-метод, экранированный путь, `host`, параметры запроса и отсутствие
  `x-amz-copy-source` непосредственно перед передачей в транспорт, а также повторно проверяет активное закрепление при
  возврате (предотвращая дублирующую отправку при `putOnce` и уничтожая запоздалые
  ответы `GET`/`HEAD` при расхождении назначения).
- Любое несоответствие назначения, недопустимый маршрут или расхождение конфигурации выбрасывает
  очищенную ошибку `S3 destination is unavailable or has changed` без утечки
  учётных данных, URL или имён бакетов. Закреплённый адаптер отклоняет повторную инициализацию
  (`onInit()` выбрасывает ошибку даже после `onDestroy()`); создайте новый экземпляр `S3Adapter`
  после изменения настроек или ротации учётных данных.

Закрепление проверяет разрешённый маршрут запроса на соответствие вашему ожидаемому плану; оно
не может определить, что находится за DNS-именем или прокси, отменить уже
отправленный запрос или подтвердить авторизацию вызывающего кода.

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

Как `LocalAdapter.exists()`, так и `S3Adapter.exists()` возвращают `false` **только**
для отсутствующего объекта (`ENOENT` локально; HTTP 404 `NotFound` или `NoSuchKey` в
S3), позволяя ошибкам доступа (403), небезопасным путям, сбоям подключения
и неоднозначным ошибкам распространяться дальше. Подсчёт
использования завершается ошибкой при наличии нечитаемых каталогов, а не возвращает на вид
полную частичную сумму. Храните постоянные данные за пределами изолированных сред выполнения приложения и
владельца выполнения.

## Операции {#operations}

При копировании передавайте адаптеру S3 исходный ключ объекта. Такой ключ, как `каталог/a b%20.png`, сохраняет и пробел, и буквальную последовательность `%20`. Кодирование заголовка копирования выполняет сам адаптер.

| Область | Методы |
| --- | --- |
| Байты и метаданные объекта | `put`, `get`, `head`, `exists` |
| Получение списка и копирование | `list`, `copy` |
| Удаление | `delete`, `deleteMany` с ошибками по отдельным ключам, `deleteVersionOnce` (S3 с версионированием) |
| Временная выдача | `getSignedUrl` |
| Составные загрузки (multipart) | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Использование хранилища | `getStorageInfo`, `scanPrefix` (ограниченная некэшируемая инвентаризация S3) |

`put` принимает поток Node `Readable` или `Buffer` и параметры `PutOptions`; `get` возвращает
поток с метаданными содержимого и поддерживает диапазоны байтов и условное чтение.
`list` использует токены продолжения и может группировать префиксы. Результаты копирования и загрузки
содержат ETag и могут содержать идентификатор версии бэкенда. Не делайте вывод о наличии версионирования на основе
необязательного поля результата.

| Контракт параметров | Поля |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` и `head(key, { signal })` принимают `AbortSignal` как в
`S3Adapter`, так и в `LocalAdapter`: прерывание отменяет ожидающие запросы к SDK или файловой системе,
уничтожает невостребованный поток S3 на этапе чтения заголовков и останавливает возвращённый
поток (включая чтение диапазона байтов).

`S3Adapter` кэширует результаты `getStorageInfo()` на `60_000` мс (`STORAGE_INFO_CACHE_TTL`),
объединяет параллельные холодные сканирования бакета от разных вызывающих сторон (заполняя кэш только
при полном обходе, возвращая поверхностные копии и прерывая активные сканирования при
`onDestroy()` или повторной инициализации), отклоняет отсутствующие, пустые, циклические или не продвигающиеся вперёд
токены пагинации S3 в `list()`, `listParts()` и `getStorageInfo()`, а также
возвращает `contentType: ''` в элементах `list()` (используйте `head()` для получения сохранённого типа
содержимого). Счётчики транспорта чтения S3 и очереди сокетов HTTP-агента можно проверять через
метод экземпляра `storage.getReadMetrics(): S3ReadMetrics` на инициализированном
`S3Adapter` (предоставляет числовые `S3ReadCounters` для `GET`/`HEAD`/`LIST`, а также
`pool: { active, idle, queued }`, без учёта `ListParts` и отменённых ожидающих запросов,
и без включения ключей, бакетов, эндпоинтов или заголовков; выбрасывает исключение при вызове до `onInit()`). В `LocalAdapter` метод `put()` вычисляет MD5 ETag и игнорирует
`checksumSHA256`, `contentLength` и `singleAttempt`; `get()` выбрасывает `new Error('Not Modified')`
при несовпадении условий; `list()` по умолчанию устанавливает `maxKeys` в `1000` (выбрасывая
`RangeError` при некорректных значениях); `uploadPart()` проверяет, что `partNumber` находится в диапазоне `1..10000`; а `getSignedUrl()`
возвращает локальный URI-заглушку `file` с параметром `?expires=<ms>`.

### Однократные загрузки в S3 без повторов {#single-attempt-s3-uploads}

Передавайте `singleAttempt: true` в `PutOptions`, когда загрузка относится к
задаче с контролем ёмкости или отслеживанием идемпотентности и S3 SDK не должен автоматически повторять
`PutObject`. Адаптер отправляет такой запрос через свой изолированный
клиент (`maxAttempts: 1`, `followRegionRedirects: false`), не затрагивая
обычные PUT-запросы, чтение, копирование, составные загрузки или параллельных вызывающих.

- **Отказы до отправки или явные отклонения** пробрасываются без изменений: ошибки валидации,
  подписи или закреплённого назначения до отправки по сети, HTTP `3xx`
  (включая `301`/`307` без перехода по редиректам), явные `4xx`, кроме
  `408`, HTTP `507` и `XMinioStorageFull`.
- **Неоднозначные сбои после отправки** (обрыв соединения, `408`, `5xx`, кроме
  `507`/`XMinioStorageFull`) выбрасывают `S3PutOutcomeUnknownError`
  (`code: 'S3_PUT_OUTCOME_UNKNOWN'`, поле `cause` сохраняется; `error.key` возвращает
  ключ объекта, не включая его в `error.message` и JSON-сериализацию).
- **Отсутствующий или пустой ETag** при успешном ответе с `singleAttempt: true` выбрасывает
  `S3PutAcknowledgementError` (`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`, не является
  `S3PutOutcomeUnknownError`). Обычные PUT-запросы сохраняют прежнее поведение с возвратом `{ etag }`.

Записывайте уникальный ключ объекта, идентификатор операции и ожидаемый дайджест до отправки,
выверяйте неопределённые результаты с помощью `head(key)` и `get(key)` на том же
адаптере и опирайтесь на надёжные прикладные подтверждения, а не воспринимайте ошибку загрузки
или последующее чтение как доказательство фиксации на уровне приложения. `singleAttempt` ограничивает
только повторы на уровне SDK — он не предотвращает повторные вызовы со стороны вызывающего кода или повторы прокси.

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

### Однократное удаление версии без повторов (`deleteVersionOnce`) {#single-attempt-version-deletion}

В закреплённом бакете S3 с включённым версионированием вызывайте
`storage.deleteVersionOnce(expected, key, versionId)` для удаления одной проверенной
неизменяемой версии объекта через изолированный клиент с одной попыткой
(`maxAttempts: 1`, `followRegionRedirects: false`):

- Отклоняет запрос **до отправки** (`Invalid S3 version deletion target`), если
  `versionId` пустой, состоит из пробелов, содержит непечатаемые символы или слишком длинный (`> 1024`), равен буквальным
  `'null'`/`'undefined'`/`'*'` (без учёта регистра), либо если `key` неоднозначен (сегменты с точками,
  обратные слэши, управляющие символы, `> 1024` байт UTF-8, некорректный
  Unicode).
- Сверяет `expected` с активным закреплением, непосредственно перед передачей по транспорту проверяет точный сериализованный
  метод `DELETE`, хост, экранированный путь и параметр запроса `versionId` (отклоняя лишние
  параметры запроса, кроме `x-id=DeleteObject`), и повторно проверяет активное закрепление при возврате ответа.
- Возвращает `{ versionId }` **только** при HTTP `204` с совпадающим
  `VersionId === versionId` и `!DeleteMarker`. Любой другой статус после отправки,
  отсутствующая или несовпадающая квитанция, смещение назначения или транспортный сбой
  выбрасывают `S3DeleteVersionOutcomeUnknownError`
  (`code: 'S3_DELETE_VERSION_OUTCOME_UNKNOWN'`). Никогда не повторяйте запрос вслепую и не
  откатывайтесь к `delete()` только по ключу; сверьте точную пару `(key, versionId)` перед
  освобождением квоты.

### Ограниченная инвентаризация по префиксу (`scanPrefix`) {#bounded-prefix-inventory}

Для сверки квот с актуальным состоянием S3 вызывайте
`storage.scanPrefix(expected, prefix, { signal, maxPages })` на закреплённом
`S3Adapter`. В отличие от `getStorageInfo()`, `scanPrefix` никогда не использует 60-секундный
кэш использования хранилища:

- Проверяет непустой, корректно сформированный `prefix` (`<= 1024` байт UTF-8) и безопасное
  целое число `maxPages >= 1` (`Invalid S3 prefix scan bounds`), а также проверяет
  точный сериализованный `GET`-запрос `ListObjectsV2` (`list-type=2`, `max-keys=1000`,
  `prefix`, `continuation-token`, без `delimiter` и лишних параметров) на каждой странице.
- Принудительно контролирует строгий побайтовый порядок ключей в UTF-8 и явно завершается ошибкой при отсутствующих,
  отрицательных или небезопасных размерах, наличии `CommonPrefixes`, повторяющихся ключах или неполной /
  превышенной пагинации (`Incomplete or inconsistent S3 prefix page`,
  `Invalid S3 prefix object`, `Unordered S3 prefix objects`,
  `S3 prefix scan exceeded its page limit`), возвращая `{ usedBytes, objectCount }`
  только после проверки последней страницы.

### Квитанции массового удаления {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` заранее снимает копию и дедуплицирует `keys` (изменение
входного массива после вызова не влияет на выполнение; точное буквальное написание ключей
сохраняется) и проверяет, что каждый элемент является непустой строкой, до отправки
первого пакета (`Invalid S3 deletion key`). Ключи отправляются пакетами по `1_000` штук
(`S3_DELETE_BATCH`, `Quiet: false`), и каждый запрошенный ключ в каждом пакете должен
встречаться **ровно один раз** в совокупности массивов `Deleted` и `Errors` с точным совпадением написания:

- Отсутствующие ключи вызывают отклонение с ошибкой `Incomplete S3 deletion result`.
- Пустые, дублирующиеся, противоречивые (присутствующие одновременно в `Deleted` и `Errors`) или посторонние
  ключи вызывают отклонение с ошибкой `Unexpected or repeated S3 deletion result`.
- Ошибки по отдельным ключам используют резервное сообщение `Message || Code || 'Deletion failed'`.

При отклонении выполнение немедленно останавливается до отправки последующих пакетов. Предыдущие пакеты
уже могли удалить объекты, поэтому вызывающий код должен сверять состояние более ранних ключей при
отклонении и всё равно проверять поле `errors`, когда промис завершается успешно.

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

### Процесс составной загрузки (multipart) {#multipart-upload-flow}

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

Для локального хранилища предоставьте сервису эксклюзивный доступ на запись к его корневому каталогу.
Операции с объектами отклоняют пути, выходящие за пределы корня, и символические ссылки внутри
него. Каталог `.uploads` и сопутствующие файлы `.meta.json` принадлежат адаптеру.
Курсор списка привязан к префиксу и разделителю, с которыми он был выдан.
В лимите `maxKeys` на странице учитываются как объекты, так и сгруппированные префиксы.

Идентификатор составной загрузки привязан к исходному ключу объекта. Завершение загрузки
проверяет переданные номера частей и ETag и собирает объект на
той же файловой системе перед заменой его содержимого. При неверной квитанции части
предыдущее содержимое остаётся доступным, а загруженные части сохраняются для повторной попытки.

Используйте `listParts`, чтобы получить от бэкенда авторитетные номера частей и ETag
перед завершением составной загрузки. Учёт локальных составных загрузок ведётся в памяти
и теряется при перезапуске процесса; используйте отказоустойчивый бэкенд, если такое ограничение
неприемлемо. Кроме того, поведение подписанных URL в локальном адаптере требует наличия HTTP-маршрута
выдачи в приложении. Отчётность об использовании S3 кэшируется и не является атомарным ограничителем квоты.

## Граница приложения {#application-boundary}

Определяйте разрешённый ключ объекта до вызова адаптера. Обеспечивайте проверку владения
ресурсом, политику доступа, лимиты загрузки и транзакционные изменения метаданных в
прикладных сервисах. Никогда не выводите права доступа лишь из факта успешной
операции с хранилищем. Частичные ошибки удаления должны оставаться видимыми для фоновых задач очистки.

Полный перечень экспортируемых типов смотрите в разделах [границы композиции](../../foundations/composition.md),
[общая политика доступа](../../auth/access-policy.md) и
[индекс API](../../reference/api-index.mdx).

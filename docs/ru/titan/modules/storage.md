---
id: "ru/titan/modules/storage"
slug: "/ru/docs/titan/modules/storage"
title: "Хранилище titan-storage"
description: "Локальное и S3-совместимое объектное хранилище за единым контрактом потокового адаптера."
locale: "ru"
canonicalId: "titan/modules/storage"
canonicalSha256: "e1a9899d2412659e"
---

# Хранилище titan-storage {#titan-storage}

Пакет `@omnitron-dev/titan-storage` предоставляет `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `S3Destination`, `S3PutOutcomeUnknownError`,
`S3PutAcknowledgementError`, `StorageModule` и токен внедрения
`STORAGE_ADAPTER`. Он отвечает за байты объектов и жизненный цикл адаптера. Записи
учётных записей, авторизация, тенанты, квоты, ссылки общего доступа и
метаданные приложения остаются в коде самого приложения.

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
реализуют один и тот же серверный потоковый интерфейс; это не клиент для
загрузки из браузера.

## Конфигурация и жизненный цикл {#configuration-and-lifecycle}

| Бэкенд | Конфигурация |
| --- | --- |
| Локальный | `storage.local.basePath`; по умолчанию `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; необязательные `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Если секция `storage.s3` отсутствует, S3 считывает `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` и `S3_BUCKET` из переменных окружения — должны быть заданы все
четыре переменные, иначе инициализация завершится ошибкой. Передавайте учётные
данные через конфигурацию среды выполнения. Локальная инициализация разрешает
настроенный путь относительно рабочего каталога приложения без создания файлов.
Первая операция с хранилищем создаёт и проверяет корневой каталог; конкурентные
операции разделяют эту работу. Таким образом, неиспользуемый локальный адаптер
не затрагивает файловую систему, если приложение обслуживается другим
провайдером. Ошибка инициализации передаётся каждому ожидающему вызывающему
коду, и после устранения проблемы с хранилищем инициализацию можно повторить.

Инициализация S3 создаёт два клиента SDK, разделяющих один пул HTTP-сокетов —
стандартный клиент с повторными попытками и выделенный клиент с одной попыткой
для операций записи с `singleAttempt: true` — и не записывает в журнал значения
бакета или конечной точки. Метод `toJSON()` возвращает `{ backend: 's3' }`,
чтобы сериализация адаптера не могла раскрыть конфигурацию, учётные данные или
клиенты. Метод `onDestroy()` уничтожает оба клиента и очищает активное
назначение. Управление жизненным циклом принадлежит Titan, когда адаптер
зарегистрирован как провайдер модуля. Вызывающий код, создающий адаптер
напрямую, должен вызывать методы его жизненного цикла самостоятельно.

### Закрепление назначения S3 {#pinning-an-s3-destination}

Когда операции с хранилищем должны обращаться строго к одному проверенному
бакету и одной конечной точке — и никогда к фоновой конечной точке AWS или
изменённой конфигурации среды выполнения — закрепите `S3Destination`
(`endpoint`, `bucket`, `region`, `forcePathStyle`), загруженный из независимого
доверенного плана:

- `S3Adapter.createVerified(config, logger, expected)` инициализирует новый
  адаптер и проверяет его активный маршрут без сетевых вызовов, уничтожая
  адаптер в случае сбоя проверки (вызывающий код по-прежнему отвечает за вызов
  `onDestroy()`).
- Для адаптера, внедрённого через DI, сузьте тип через
  `storage instanceof S3Adapter` и вызовите
  `storage.assertDestination(expected)` после инициализации.
- `endpoint` должен быть явным источником HTTP или HTTPS без учётных данных
  (без userinfo, префикса пути, строки запроса или фрагмента); `bucket`, `region`
  (по умолчанию `'us-east-1'`) и `forcePathStyle` (по умолчанию `true`) должны
  совпадать в точности.
- После закрепления промежуточное ПО проверяет как текущую конфигурацию, так и
  разрешённый HTTP-запрос (`protocol`, `hostname`, `port` и префикс пути бакета)
  перед каждой отправкой через SDK — **включая повторные попытки**,
  `getSignedUrl()` и `getStorageInfo()` (даже до возврата кэшированных данных об
  использовании).
- Любое несоответствие назначения, некорректный маршрут или расхождение
  конфигурации выбрасывает очищенную ошибку
  `S3 destination is unavailable or has changed` без утечки учётных данных,
  URL-адресов или имён бакетов. Закреплённый адаптер отклоняет повторную
  инициализацию (`onInit()` выбрасывает ошибку даже после `onDestroy()`); после
  изменения настроек или ротации учётных данных создайте новый экземпляр
  `S3Adapter`.

Закрепление проверяет разрешённый маршрут запроса на соответствие вашему
ожидаемому плану; оно не может определить, что находится за DNS-именем или
прокси-сервером, отменить уже отправленный запрос или доказать авторизацию
вызывающей стороны.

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

И `LocalAdapter.exists()`, и `S3Adapter.exists()` возвращают `false` **только**
для отсутствующего объекта (`ENOENT` локально; HTTP 404 `NotFound` или
`NoSuchKey` в S3), позволяя ошибкам прав доступа (403), небезопасным путям,
сбоям подключения и неоднозначным ошибкам распространяться дальше. Расчёт
используемого объёма завершается ошибкой при наличии нечитаемых каталогов, а не
возвращает кажущийся полным частичный итог. Храните постоянные данные за
пределами изолированных сред выполнения приложения и владельца исполнения.

## Операции {#operations}

При копировании передавайте в S3-адаптер исходный ключ объекта. Такой ключ, как
`каталог/a b%20.png`, сохраняет и свой пробел, и буквальную последовательность
`%20`. Адаптер сам кодирует заголовок копирования.

| Область | Методы |
| --- | --- |
| Байты объекта и метаданные | `put`, `get`, `head`, `exists` |
| Листинг и копирование | `list`, `copy` |
| Удаление | `delete`, `deleteMany` с ошибками по каждому ключу |
| Временная выдача | `getSignedUrl` |
| Составные загрузки | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Использование пространства | `getStorageInfo` |

Метод `put` принимает Node `Readable` или `Buffer` и `PutOptions`; метод `get`
возвращает поток с метаданными содержимого и поддерживает диапазоны байтов и
условное чтение. Метод `list` использует токены продолжения и может
группировать префиксы. Результаты копирования и загрузки содержат ETag и могут
содержать идентификатор версии бэкенда. Не делайте выводов о наличии
версионирования по необязательному полю результата.

| Контракт опций | Поля |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

Методы `get(key, { signal })` и `head(key, { signal })` принимают `AbortSignal`
как в `S3Adapter`, так и в `LocalAdapter`: прерывание отменяет ожидающие запросы
к SDK или файловой системе, уничтожает невостребованный поток S3 на этапе
заголовков и останавливает возвращённый поток (включая чтение диапазонов
байтов).

`S3Adapter` кэширует результаты `getStorageInfo()` на `60_000` мс
(`STORAGE_INFO_CACHE_TTL`), объединяет конкурентные холодные сканирования бакета
между вызывающими сторонами (заполняя кэш только после полного обхода, возвращая
поверхностные копии и прерывая активные сканирования при `onDestroy()` или
повторной инициализации), отклоняет отсутствующие, пустые, циклические или не
продвигающиеся вперёд токены пагинации S3 в `list()`, `listParts()` и
`getStorageInfo()`, а также возвращает `contentType: ''` для записей `list()`
(используйте `head()` для получения сохранённого типа содержимого). Просматривайте
транспортные счётчики чтения S3 и очереди сокетов HTTP-агента через
`S3Adapter.getReadMetrics(): S3ReadMetrics` (метод предоставляет числовые
счётчики `S3ReadCounters` для `GET`/`HEAD`/`LIST`, а также
`pool: { active, idle, queued }`, за исключением `ListParts` и отменённых
ожидающих запросов, без ключей, бакетов, конечных точек и заголовков). В
`LocalAdapter` метод `put()` вычисляет MD5 ETag и игнорирует `checksumSHA256`,
`contentLength` и `singleAttempt`; `get()` выбрасывает
`new Error('Not Modified')` при несоответствии условия; `list()` по умолчанию
устанавливает `maxKeys` равным `1000` (выбрасывая `RangeError` при некорректных
значениях); `uploadPart()` проверяет, что `partNumber` находится в диапазоне
`1..10000`; а `getSignedUrl()` возвращает локальный URI-заглушку со схемой
`file` и параметром `?expires=<ms>`.

### Загрузки в S3 с одной попыткой {#single-attempt-s3-uploads}

Передайте `singleAttempt: true` в `PutOptions`, если загрузка относится к
заданию с контролем пропускной способности или отслеживанием идемпотентности и
S3 SDK не должен автоматически повторять `PutObject`. Адаптер отправляет такой
запрос через свой изолированный клиент (`maxAttempts: 1`,
`followRegionRedirects: false`), не затрагивая обычные операции PUT, чтения,
копирования, составные загрузки или конкурентных вызывающих.

- **Отказы до отправки или явные отказы** распространяются без изменений: ошибки
  валидации, подписи или закреплённого назначения до отправки по сети, HTTP
  `3xx` (включая `301`/`307` без следования перенаправлениям), явные `4xx`,
  кроме `408`, HTTP `507` и `XMinioStorageFull`.
- **Неоднозначные сбои после отправки** (разорванные соединения, `408`, `5xx`,
  кроме `507`/`XMinioStorageFull`) выбрасывают `S3PutOutcomeUnknownError`
  (`code: 'S3_PUT_OUTCOME_UNKNOWN'`, `cause` сохраняется; `error.key` возвращает
  ключ объекта, при этом исключая его из `error.message` и сериализации JSON).
- **Отсутствующий или пустой ETag** при успешном ответе на запрос с
  `singleAttempt: true` выбрасывает `S3PutAcknowledgementError`
  (`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`, не является экземпляром
  `S3PutOutcomeUnknownError`). Обычные операции PUT сохраняют прежнее
  поведение возврата `{ etag }`.

Записывайте уникальный ключ объекта, идентификатор операции и ожидаемый дайджест
до отправки, сверяйте неопределённые исходы с помощью `head(key)` и `get(key)` на
том же адаптере и опирайтесь на надёжные подтверждения уровня приложения, а не
считайте ошибку загрузки или последующее чтение доказательством фиксации
операции в приложении. Опция `singleAttempt` ограничивает только повторные
попытки SDK — она не предотвращает повторные вызовы со стороны вызывающего кода
или повторные попытки прокси-сервера.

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

### Подтверждения массового удаления {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` предварительно снимает копию и дедуплицирует `keys`
(изменение входного массива после вызова не имеет эффекта; точное буквальное
написание ключей сохраняется) и проверяет, что каждый элемент является непустой
строкой, до отправки какого-либо пакета (`Invalid S3 deletion key`). Ключи
отправляются пакетами по `1_000` ключей (`S3_DELETE_BATCH`, `Quiet: false`), и
каждый запрошенный ключ в каждом пакете должен присутствовать **ровно один раз**
в совокупности массивов `Deleted` и `Errors` с точным совпадением написания:

- Отсутствующие ключи приводят к отклонению с ошибкой
  `Incomplete S3 deletion result`.
- Пустые, дублирующиеся, противоречивые (присутствующие одновременно в `Deleted`
  и `Errors`) или посторонние ключи приводят к отклонению с ошибкой
  `Unexpected or repeated S3 deletion result`.
- Ошибки по отдельным ключам используют резервное значение
  `Message || Code || 'Deletion failed'`.

Отклонение немедленно останавливает выполнение до отправки последующих пакетов.
Предыдущие пакеты уже могли удалить объекты, поэтому при отклонении вызывающий
код должен сверить более ранние ключи, а также всегда проверять `errors`, когда
промис разрешается успешно.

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

### Процесс составной загрузки {#multipart-upload-flow}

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

Для локального хранилища предоставьте сервису исключительные права записи в его
корневой каталог. Операции с объектами отклоняют пути, выходящие за пределы
корня, и символические ссылки внутри него. Каталог `.uploads` и сопутствующие
файлы `.meta.json` принадлежат адаптеру. Курсор листинга привязан к префиксу и
разделителю, с которыми он был выдан. Страница учитывает в лимите `maxKeys` как
объекты, так и сгруппированные префиксы.

Идентификатор составной загрузки привязан к её исходному ключу объекта.
Завершение загрузки проверяет переданные номера частей и их ETag и собирает
объект в той же файловой системе перед заменой его содержимого. Некорректное
подтверждение части оставляет прежнее содержимое доступным, а загруженные части —
готовыми к повторной попытке.

Используйте `listParts`, чтобы получить авторитетные номера частей и ETag от
бэкенда перед завершением составной загрузки. Учёт локальных составных загрузок
хранится в памяти и теряется при перезапуске процесса; используйте
отказоустойчивый бэкенд, если такое ограничение неприемлемо. Поведение
подписанных URL локального адаптера также требует наличия HTTP-маршрута выдачи в
приложении. Отчётность об использовании S3 кэшируется и не является атомарным
ограничителем квоты.

## Границы приложения {#application-boundary}

Определяйте разрешённый ключ объекта до вызова адаптера. Обеспечивайте владение
ресурсами, политику доступа, лимиты загрузки и транзакционные изменения
метаданных в сервисах приложения. Никогда не выводите авторизацию лишь из
успешного выполнения операции хранилища. Ошибки частичного удаления должны
оставаться видимыми для фоновых заданий очистки.

Полный перечень экспортируемых типов см. в разделах
[границы композиции](../../foundations/composition.md),
[общая политика доступа](../../auth/access-policy.md) и
[справочник API](../../reference/api-index.mdx).

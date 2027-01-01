---
id: "ru/titan/modules/storage"
slug: "/ru/docs/titan/modules/storage"
title: "Хранилище titan-storage"
description: "Локальное и S3-совместимое объектное хранилище за единым контрактом потокового адаптера."
locale: "ru"
canonicalId: "titan/modules/storage"
canonicalSha256: "882ffdfa6da728d1"
---

# Хранилище titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` предоставляет `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` и токен внедрения `STORAGE_ADAPTER`.
Он отвечает за байты объектов и жизненный цикл адаптера. Учётные записи,
авторизация, тенанты, квоты, ссылки для общего доступа и метаданные приложения
остаются в коде приложения.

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

Модуль предоставляет метод `StorageModule.forRoot({ backend: 's3' | 'local' })`
(без опций `forRootAsync` или `isGlobal`) и регистрирует один выбранный адаптер
с использованием зависимостей конфигурации и логгера Titan. В настоящее время
пакет включает зависимости S3 SDK; выбор локального бэкенда позволяет избежать
инициализации клиента S3, но не удаляет эти пакеты из установки. Оба адаптера
реализуют один и тот же серверный потоковый интерфейс; это не клиент для
загрузки из браузера.

## Конфигурация и жизненный цикл {#configuration-and-lifecycle}

| Бэкенд | Конфигурация |
| --- | --- |
| Local | `storage.local.basePath`; по умолчанию `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; необязательные параметры `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Если раздел `storage.s3` отсутствует, S3 считывает переменные `S3_ENDPOINT`,
`S3_ACCESS_KEY`, `S3_SECRET_KEY` и `S3_BUCKET` из окружения — все четыре
переменные должны быть заданы, иначе инициализация завершится ошибкой.
Передавайте учётные данные через конфигурацию времени выполнения. Локальная
инициализация разрешает настроенный путь относительно рабочего каталога
приложения без создания файлов. Первая операция с хранилищем создаёт и
проверяет корневой каталог; параллельные операции разделяют эту работу. Таким
образом, неиспользуемый локальный адаптер не затрагивает файловую систему, когда
приложение обслуживается другим провайдером. Ошибка инициализации доходит до
каждого ожидающего вызывающего кода и может быть повторена после устранения
проблемы с хранилищем.

Инициализация S3 создаёт клиент; завершение работы уничтожает его. Управление
жизненным циклом принадлежит Titan, когда адаптер зарегистрирован как провайдер
модуля. Вызывающий код, создающий адаптер напрямую, должен самостоятельно
вызывать методы его жизненного цикла.

Как `LocalAdapter.exists()`, так и `S3Adapter.exists()` возвращают `false`
**только** для отсутствующего объекта (`ENOENT` локально; HTTP 404 `NotFound`
или `NoSuchKey` в S3), позволяя ошибкам доступа (403), небезопасным путям,
сбоям соединения и неоднозначным ошибкам распространяться дальше. Подсчёт
занятого объёма завершается ошибкой на нечитаемых каталогах, вместо того чтобы
возвращать на вид полный, но на деле неполный итог. Храните постоянные данные
за пределами изолированных сред выполнения приложения и владельца выполнения.

## Операции {#operations}

При копировании передавайте адаптеру S3 исходный ключ объекта. Такой ключ, как
`каталог/a b%20.png`, сохраняет и пробел, и буквальную последовательность `%20`.
Кодирование заголовка копирования выполняет сам адаптер.

| Область | Методы |
| --- | --- |
| Байты объекта и метаданные | `put`, `get`, `head`, `exists` |
| Получение списка и копирование | `list`, `copy` |
| Удаление | `delete`, `deleteMany` с ошибками по отдельным ключам |
| Временная выдача | `getSignedUrl` |
| Составные загрузки (multipart) | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Использование хранилища | `getStorageInfo` |

Метод `put` принимает Node `Readable` или `Buffer` и `PutOptions`; `get`
возвращает поток с метаданными содержимого и поддерживает диапазоны байтов и
условное чтение. `list` использует токены продолжения и может группировать
префиксы. Результаты копирования и загрузки содержат ETag и могут содержать
идентификатор версии бэкенда. Не делайте вывод о наличии версионирования по
необязательному полю результата.

| Контракт опций | Поля |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

Методы `get(key, { signal })` и `head(key, { signal })` принимают `AbortSignal`
как в `S3Adapter`, так и в `LocalAdapter`: прерывание отменяет ожидающие запросы
к SDK или файловой системе, уничтожает невостребованный поток S3 на этапе чтения
заголовков и останавливает возвращённый поток (включая чтение диапазонов
байтов).

`S3Adapter` кэширует результаты `getStorageInfo()` на `60_000` мс
(`STORAGE_INFO_CACHE_TTL`), объединяет параллельные холодные сканирования бакета
между вызывающими сторонами (заполняя кэш только при полном обходе, возвращая
поверхностные копии и прерывая активные сканирования при `onDestroy()` или
повторной инициализации), группирует вызовы `deleteMany` пакетами по `1_000`
ключей (`S3_DELETE_BATCH`), отклоняет отсутствующие, пустые, циклические или не
продвигающиеся вперёд токены пагинации S3 в `list()`, `listParts()` и
`getStorageInfo()`, а также возвращает `contentType: ''` для элементов `list()`
(используйте `head()` для получения сохранённого типа содержимого). Счётчики
транспортного уровня чтения S3 и очереди сокетов HTTP-агента можно проверять
через `S3Adapter.getReadMetrics(): S3ReadMetrics` (предоставляет числовые
`S3ReadCounters` для `GET`/`HEAD`/`LIST` и `pool: { active, idle, queued }`,
исключая `ListParts` и отменённые ожидания, без ключей, бакетов, конечных точек и
заголовков). В `LocalAdapter` метод `put()` вычисляет MD5 ETag и игнорирует
`checksumSHA256` / `contentLength`; `get()` выбрасывает `new Error('Not Modified')`
при несоответствии условия; `list()` использует `maxKeys` по умолчанию `1000`
(выбрасывая `RangeError` при недопустимых значениях); `uploadPart()` проверяет,
что `partNumber` находится в диапазоне `1..10000`; а `getSignedUrl()` возвращает
локальный URI-заглушку `file` с параметром `?expires=<ms>`.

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

### Сценарий составной загрузки (multipart) {#multipart-upload-flow}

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

Для локального хранилища предоставьте сервису эксклюзивный доступ на запись к
его корневому каталогу. Операции с объектами отклоняют пути, выходящие за
пределы корня, и символические ссылки внутри него. Каталог `.uploads` и
сопутствующие файлы `.meta.json` принадлежат адаптеру. Курсор списка привязан к
префиксу и разделителю, с которыми он был выдан. Страница учитывает в лимите
`maxKeys` как объекты, так и сгруппированные префиксы.

Идентификатор составной загрузки привязан к исходному ключу объекта. Завершение
загрузки проверяет переданные номера частей и ETag и собирает объект в той же
файловой системе перед заменой его содержимого. Ошибочные данные части оставляют
прежнее содержимое доступным, а загруженные части — готовыми для повторной
попытки.

Используйте `listParts`, чтобы получить авторитетные номера частей и ETag от
бэкенда перед завершением составной загрузки. Локальный учёт составных
загрузок хранится в памяти и теряется при перезапуске процесса; используйте
надёжный внешний бэкенд, если такое ограничение неприемлемо. Поведение
подписанных URL локального адаптера также требует маршрута HTTP-доставки на
уровне приложения. Отчётность об использовании S3 кэшируется и не является
атомарным ограничителем квоты.

## Граница приложения {#application-boundary}

Определяйте разрешённый ключ объекта до вызова адаптера. Обеспечивайте проверку
владения ресурсом, политик доступа, лимитов загрузки и транзакционных изменений
метаданных в сервисах приложения. Никогда не выводите авторизацию только из
успешного выполнения операции с хранилищем. Ошибки частичного удаления должны
оставаться видимыми для задач очистки.

Полный список экспортируемых типов см. в разделах
[границы композиции](../../foundations/composition.md),
[общая политика доступа](../../auth/access-policy.md) и
[справочник API](../../reference/api-index.mdx).

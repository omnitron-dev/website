---
id: "ru/titan/modules/storage"
slug: "/ru/docs/titan/modules/storage"
title: "Модуль titan-storage"
description: "Локальное и S3-совместимое объектное хранилище за единым контрактом потокового адаптера."
locale: "ru"
canonicalId: "titan/modules/storage"
canonicalSha256: "dbeb31d880c0a5bc"
---

# Модуль titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` предоставляет `StorageAdapter`, `LocalAdapter`, `S3Adapter`, `StorageModule` и токен внедрения `STORAGE_ADAPTER`. Он отвечает за байты объектов и жизненный цикл адаптера. Учётные записи, авторизация, тенанты, квоты, ссылки для общего доступа и метаданные приложения остаются в коде приложения.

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

Модуль регистрирует один выбранный адаптер, используя зависимости конфигурации и логгера Titan. В настоящее время пакет включает зависимости S3 SDK; выбор локального бэкенда позволяет избежать инициализации S3-клиента, но не удаляет эти пакеты из установки. Оба адаптера реализуют один и тот же серверный потоковый интерфейс; это не клиент для загрузки из браузера.

## Конфигурация и жизненный цикл {#configuration-and-lifecycle}

| Бэкенд | Конфигурация |
| --- | --- |
| Локальный | `storage.local.basePath`; по умолчанию `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; необязательные `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

Если секция `storage.s3` отсутствует, S3 считывает `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` и `S3_BUCKET` из переменных окружения. Передавайте учётные данные через конфигурацию времени выполнения. Локальная инициализация разрешает настроенный путь относительно рабочего каталога приложения без создания файлов. Первая операция с хранилищем создаёт и проверяет корневой каталог; параллельные операции разделяют эту работу. Таким образом, неиспользуемый локальный адаптер не затрагивает файловую систему, если приложение обслуживается другим провайдером. Ошибка инициализации передаётся каждому ожидающему вызывающему коду и может быть повторена после устранения проблемы с хранилищем.

Инициализация S3 создаёт клиент, а завершение работы уничтожает его. Владение жизненным циклом принадлежит Titan, когда адаптер зарегистрирован как провайдер модуля. Вызывающий код, создающий адаптер напрямую, должен управлять его жизненным циклом самостоятельно.

Метод `exists()` возвращает `false` для отсутствующего объекта. Ошибки прав доступа, небезопасные пути и повреждённые метаданные остаются ошибками. Расчёт занятого пространства завершается ошибкой при наличии нечитаемых каталогов, вместо того чтобы возвращать на вид полный, но частичный итог. Храните постоянные данные за пределами изолированных сред выполнения приложения и владельца исполнения.

## Операции {#operations}

При копировании передавайте S3-адаптеру исходный ключ объекта. Такой ключ, как `каталог/a b%20.png`, сохраняет как пробел, так и буквальную последовательность `%20`. Адаптер кодирует заголовок копирования.

| Область | Методы |
| --- | --- |
| Байты и метаданные объектов | `put`, `get`, `head`, `exists` |
| Список и копирование | `list`, `copy` |
| Удаление | `delete`, `deleteMany` с ошибками по отдельным ключам |
| Временная выдача | `getSignedUrl` |
| Составная загрузка | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Использование | `getStorageInfo` |

`put` принимает поток Node `Readable` или `Buffer` и `PutOptions`; `get` возвращает поток с метаданными содержимого и поддерживает диапазоны байтов и условное чтение. `list` использует токены продолжения и может группировать префиксы. Результаты копирования и загрузки содержат ETag и могут содержать идентификатор версии бэкенда. Не делайте вывод о наличии версионирования по необязательному полю результата.

| Контракт параметров | Поля |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start, end? }`), `ifNoneMatch`, `ifModifiedSince` |
| `CopyOptions` | `metadataDirective` (`'COPY' \| 'REPLACE'`), `contentType`, `metadata` |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`S3Adapter` кэширует результаты `getStorageInfo()` на `60_000` мс (`STORAGE_INFO_CACHE_TTL`) и группирует вызовы `deleteMany` пакетами по `1_000` ключей (`S3_DELETE_BATCH`).

### Потоковые чтение/запись и подписанные URL {#streaming-and-signed-urls}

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

Для локального хранилища предоставьте сервису исключительный доступ на запись в его корневой каталог. Операции с объектами отклоняют пути, выходящие за пределы корня, и символические ссылки внутри него. Каталог `.uploads` и сопутствующие файлы `.meta.json` принадлежат адаптеру. Курсор списка привязан к префиксу и разделителю, с которыми он был выдан. На одной странице в лимит `maxKeys` засчитываются как объекты, так и сгруппированные префиксы.

Идентификатор составной загрузки привязан к её исходному ключу объекта. Завершение загрузки проверяет переданные номера частей и ETag и собирает объект на той же файловой системе перед заменой его содержимого. Некорректный отчёт о частях оставляет прежнее содержимое доступным, а загруженные части — готовыми к повторной попытке.

Используйте `listParts` для получения авторитетных номеров частей и ETag от бэкенда перед завершением составной загрузки. В локальном адаптере учёт составных загрузок хранится в памяти и теряется при перезапуске процесса; используйте надёжный бэкенд, если такое ограничение неприемлемо. Кроме того, для работы подписанных URL локального адаптера требуется маршрут HTTP-доставки на уровне приложения. Отчёт об использовании пространства в S3 кэшируется и не является атомарным ограничителем квоты.

## Граница приложения {#application-boundary}

Определяйте разрешённый ключ объекта до вызова адаптера. Обеспечивайте владение ресурсами, политику доступа, ограничения загрузки и транзакционные изменения метаданных в сервисах приложения. Никогда не выводите факт авторизации лишь из успешной операции с хранилищем. Ошибки частичного удаления должны оставаться видимыми для фоновых задач очистки.

Полный список экспортируемых типов приведён в разделах [границы композиции](../../foundations/composition.md), [общая политика доступа](../../auth/access-policy.md) и в [справочнике API](../../reference/api-index.mdx).

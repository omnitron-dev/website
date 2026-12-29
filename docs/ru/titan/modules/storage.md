---
id: "ru/titan/modules/storage"
slug: "/ru/docs/titan/modules/storage"
title: "Модуль titan-storage"
description: "Локальное и S3-объектное хранилище за единым контрактом потокового адаптера."
locale: "ru"
canonicalId: "titan/modules/storage"
canonicalSha256: "47f8104d7ea852eb"
---

# Модуль titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` предоставляет `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` и токен внедрения `STORAGE_ADAPTER`.
Он отвечает за байты объектов и жизненный цикл адаптера. Учётные записи,
авторизация, тенанты, квоты, ссылки для общего доступа и метаданные приложения
остаются в коде самого приложения.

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
параметров `forRootAsync` и `isGlobal`) и регистрирует один выбранный адаптер,
используя зависимости конфигурации и логгера Titan. На данный момент пакет
включает зависимости S3 SDK; выбор локального бэкенда позволяет избежать
инициализации клиента S3, но не удаляет эти пакеты из установки. Оба адаптера
реализуют один и тот же серверный потоковый интерфейс; это не клиент загрузки
для браузера.

## Конфигурация и жизненный цикл {#configuration-and-lifecycle}

| Бэкенд | Конфигурация |
| --- | --- |
| Локальный | `storage.local.basePath`; по умолчанию `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; необязательные параметры `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Если конфигурация `storage.s3` отсутствует, S3 считывает из окружения переменные
`S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` и `S3_BUCKET` — должны быть
заданы все четыре переменные, иначе инициализация завершится ошибкой. Передавайте
учётные данные через конфигурацию времени выполнения. Локальная инициализация
разрешает настроенный путь относительно рабочей директории приложения, не
создавая файлов. Первая операция с хранилищем создаёт и проверяет корневую
директорию; конкурентные операции разделяют эту работу. Таким образом,
неиспользуемый локальный адаптер не затрагивает файловую систему, если приложение
обслуживается другим провайдером. Ошибка инициализации передаётся каждому
ожидающему вызывающему коду, после чего инициализацию можно повторить после
устранения проблемы с хранилищем.

Инициализация S3 создаёт клиент, а завершение работы уничтожает его. Владение
жизненным циклом принадлежит Titan, когда адаптер зарегистрирован как провайдер
модуля. Вызывающий код, создающий адаптер напрямую, должен управлять его
жизненным циклом самостоятельно.

`LocalAdapter.exists()` возвращает `false` для отсутствующего объекта, позволяя
ошибкам прав доступа, небезопасным путям и повреждённым метаданным
распространяться дальше в виде исключений. `S3Adapter.exists()` возвращает
`false` при любой ошибке `HeadObject` (включая ошибки аутентификации, прав
доступа или сети), поэтому вызывайте `head()` напрямую, когда вам нужно
отличить отсутствующие объекты от транспортных ошибок или проблем с учётными
данными. Подсчёт занятого объёма завершается ошибкой при встрече с нечитаемыми
директориями вместо возврата внешне полного частичного итога. Храните постоянные
данные вне изолированных сред выполнения приложения и execution-owner.

## Операции {#operations}

При копировании передавайте S3-адаптеру исходный ключ объекта. Такой ключ, как
`каталог/a b%20.png`, сохраняет и пробел, и буквальную последовательность `%20`.
Кодирование заголовка копирования выполняет сам адаптер.

| Область | Методы |
| --- | --- |
| Байты объектов и метаданные | `put`, `get`, `head`, `exists` |
| Листинг и копирование | `list`, `copy` |
| Удаление | `delete`, `deleteMany` с ошибками по отдельным ключам |
| Временная выдача | `getSignedUrl` |
| Составные загрузки (multipart) | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Использование | `getStorageInfo` |

`put` принимает Node `Readable` или `Buffer` и `PutOptions`; `get` возвращает
поток с метаданными содержимого и поддерживает диапазоны байтов и условное
чтение. `list` использует токены продолжения и может группировать префиксы.
Результаты копирования и загрузки содержат ETag и могут содержать идентификатор
версии бэкенда. Не делайте выводов о наличии версионирования по необязательному
полю результата.

| Контракт параметров | Поля |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`S3Adapter` кэширует результаты `getStorageInfo()` на `60_000` мс
(`STORAGE_INFO_CACHE_TTL`), разбивает вызовы `deleteMany` на пакеты по `1_000`
ключей (`S3_DELETE_BATCH`) и возвращает `contentType: ''` для элементов `list()`
(для получения сохранённого типа содержимого используйте `head()`). В
`LocalAdapter` метод `put()` вычисляет MD5 ETag и игнорирует `checksumSHA256` /
`contentLength`; `get()` выбрасывает `new Error('Not Modified')` при
несовпадении условия; `list()` задаёт `maxKeys` по умолчанию равным `1000` (и
выбрасывает `RangeError` при некорректных значениях); `uploadPart()` проверяет,
что `partNumber` находится в диапазоне `1..10000`; а `getSignedUrl()` возвращает
локальный URI-заглушку со схемой `file` и параметром `?expires=<ms>`.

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

Для локального хранилища предоставьте сервису эксклюзивный доступ на запись к
его корневой директории. Операции с объектами отклоняют пути, выходящие за
пределы корня, и символические ссылки внутри него. Директория `.uploads` и
вспомогательные файлы `.meta.json` принадлежат адаптеру. Курсор листинга
привязан к выдавшим его префиксу и разделителю. Страница учитывает в лимите
`maxKeys` как объекты, так и сгруппированные префиксы.

Идентификатор составной загрузки привязан к исходному ключу объекта. Завершение
загрузки проверяет переданные номера частей и ETag и собирает объект в той же
файловой системе перед заменой его содержимого. Некорректное подтверждение части
оставляет предыдущее содержимое доступным, а загруженные части — готовыми к
повторной попытке.

Используйте `listParts` для получения авторитетных номеров частей и ETag от
бэкенда перед завершением составной загрузки. Учёт локальных составных загрузок
ведётся в памяти и теряется при перезапуске процесса; используйте надёжный
персистентный бэкенд, если такое ограничение неприемлемо. Поведение подписанных
URL у локального адаптера также требует наличия HTTP-маршрута выдачи в
приложении. Отчётность об использовании S3 кэшируется и не является атомарным
механизмом квотирования.

## Граница приложения {#application-boundary}

Определяйте разрешённый ключ объекта до вызова адаптера. Обеспечивайте проверку
владения ресурсом, политику доступа, лимиты загрузки и транзакционные изменения
метаданных в сервисах приложения. Никогда не выводите авторизацию только из
факта успешной операции хранилища. Ошибки частичного удаления должны оставаться
видимыми для заданий очистки.

Полный список экспортируемых типов см. в разделах
[границы композиции](../../foundations/composition.md),
[общая политика доступа](../../auth/access-policy.md) и
[справочник API](../../reference/api-index.mdx).

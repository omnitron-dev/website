---
id: "ru/titan/modules/storage"
slug: "/ru/docs/titan/modules/storage"
title: "Модуль titan-storage"
description: "Локальное и S3-совместимое объектное хранилище за единым контрактом потокового адаптера."
locale: "ru"
canonicalId: "titan/modules/storage"
canonicalSha256: "ef5a8cc8e212e2c4"
---

# Модуль titan-storage {#titan-storage}

Пакет `@omnitron-dev/titan-storage` предоставляет `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` и токен внедрения `STORAGE_ADAPTER`.
Он отвечает за байты объектов и жизненный цикл адаптера. Учётные записи,
авторизация, тенанты, квоты, ссылки общего доступа и метаданные приложения
остаются в коде вашего приложения.

```ts
import { StorageModule } from '@omnitron-dev/titan-storage';

const storage = StorageModule.forRoot({ backend: 'local' });
// Include `storage` in the application's module imports.
```

Модуль регистрирует один выбранный адаптер, используя зависимости конфигурации
и логгера Titan. В настоящее время пакет включает зависимости S3 SDK; выбор
локального бэкенда позволяет избежать инициализации S3-клиента, но не удаляет
эти пакеты из установки. Оба адаптера реализуют один и тот же серверный потоковый
интерфейс; это не клиент загрузки для браузера.

## Конфигурация и жизненный цикл {#configuration-and-lifecycle}

| Бэкенд | Конфигурация |
| --- | --- |
| Local | `storage.local.basePath`; по умолчанию `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; необязательные параметры `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

Если `storage.s3` отсутствует, адаптер S3 считывает `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` и `S3_BUCKET` из переменных окружения. Передавайте учётные данные
через конфигурацию времени выполнения. Локальная инициализация разрешает настроенный
путь относительно рабочего каталога приложения без создания файлов. Первая операция
с хранилищем создаёт и проверяет корневой каталог; конкурентные операции разделяют
эту работу. Таким образом, неиспользуемый локальный адаптер не затрагивает файловую
систему, если приложение обслуживает другой провайдер. Ошибка инициализации
передаётся каждому ожидающему вызывающему коду и допускает повторную попытку после
устранения проблемы с хранилищем.

Инициализация S3 создаёт клиент, а завершение работы уничтожает его. Управление
жизненным циклом принадлежит Titan, если адаптер зарегистрирован как провайдер
модуля. Вызывающий код, создающий адаптер напрямую, должен управлять его
жизненным циклом самостоятельно.

Метод `exists()` возвращает `false` для отсутствующего объекта. Ошибки прав доступа,
небезопасные пути и повреждённые метаданные по-прежнему вызывают ошибки. Подсчёт
используемого места завершается ошибкой при встрече нечитаемых каталогов, вместо того
чтобы возвращать неполный итог под видом полного. Храните постоянные данные за
пределами изолированных сред выполнения приложения и владельца исполнения.

## Операции {#operations}

При копировании передавайте адаптеру S3 исходный ключ объекта. Такой ключ, как `каталог/a b%20.png`, сохраняет и пробел, и буквальную последовательность `%20`. Адаптер самостоятельно кодирует заголовок копирования.

| Область | Методы |
| --- | --- |
| Байты объектов и метаданные | `put`, `get`, `head`, `exists` |
| Получение списка и копирование | `list`, `copy` |
| Удаление | `delete`, `deleteMany` с ошибками по отдельным ключам |
| Временная выдача | `getSignedUrl` |
| Составные загрузки (multipart) | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Использование хранилища | `getStorageInfo` |

Метод `put` принимает поток Node `Readable` или `Buffer` и `PutOptions`; метод `get`
возвращает поток с метаданными содержимого и поддерживает диапазоны байтов, а также
условное чтение. Метод `list` использует токены продолжения и может группировать префиксы.
Результаты копирования и загрузки содержат ETag и могут включать идентификатор версии
бэкенда. Не делайте вывод о наличии версионирования на основании необязательного поля результата.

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

### Сценарий составной загрузки {#multipart-upload-flow}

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

Для локального хранилища предоставьте сервису эксклюзивный доступ на запись к его
корневому каталогу. Операции с объектами отклоняют пути, выходящие за пределы корня,
а также символические ссылки внутри него. Каталог `.uploads` и сопутствующие файлы
`.meta.json` принадлежат адаптеру. Курсор списка привязан к префиксу и разделителю,
для которых он был выдан. В лимит `maxKeys` на странице включаются как объекты, так
и сгруппированные префиксы.

Идентификатор составной загрузки привязан к исходному ключу объекта. Завершение
проверяет переданные номера частей и значения ETag и собирает объект на той же
файловой системе перед заменой его содержимого. При неверном подтверждении части
предыдущее содержимое остаётся доступным, а загруженные части — готовыми для
повторной попытки.

Используйте `listParts`, чтобы получить от бэкенда актуальные номера частей и ETag
перед завершением составной загрузки. Учёт составных загрузок в локальном адаптере
ведётся в памяти и теряется при перезапуске процесса; используйте надёжный внешний
бэкенд, если это ограничение неприемлемо. Кроме того, работа подписанных URL в
локальном адаптере требует наличия HTTP-маршрута выдачи на стороне приложения. Отчёт
об использовании S3 кэшируется и не является атомарным ограничителем квоты.

## Граница ответственности приложения {#application-boundary}

Определяйте разрешённый ключ объекта до вызова адаптера. Обеспечивайте контроль
владения ресурсами, политику доступа, ограничения на загрузку и транзакционные
изменения метаданных в сервисах приложения. Никогда не выводите авторизацию только
из успешного выполнения операции с хранилищем. Частичные ошибки удаления должны
оставаться видимыми для задач очистки.

Полный перечень экспортируемых типов приведён в разделах
[границы композиции](../../foundations/composition.md),
[общая политика доступа](../../auth/access-policy.md) и
[справочник API](../../reference/api-index.mdx).

---
id: "uk/titan/modules/storage"
slug: "/uk/docs/titan/modules/storage"
title: "Модуль titan-storage"
description: "Локальне та S3-сумісне об'єктне сховище за єдиним контрактом потокового адаптера."
locale: "uk"
canonicalId: "titan/modules/storage"
canonicalSha256: "dbeb31d880c0a5bc"
---

# Модуль titan-storage {#titan-storage}

Пакет `@omnitron-dev/titan-storage` надає `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` і токен ін'єкції `STORAGE_ADAPTER`.
Він відповідає за байти об'єктів та життєвий цикл адаптера. Облікові записи, авторизація,
тенанти, квоти, посилання для спільного доступу та метадані застосунку залишаються в коді застосунку.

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

Модуль реєструє один обраний адаптер, використовуючи залежності конфігурації та логера Titan. Наразі пакет містить залежності S3 SDK; вибір
локального бекенду дозволяє уникнути ініціалізації клієнта S3, але не вилучає ці
пакети зі встановлення. Обидва адаптери реалізують однаковий серверний
потоковий інтерфейс; це не клієнт для завантаження з браузера.

## Конфігурація та життєвий цикл {#configuration-and-lifecycle}

| Бекенд | Конфігурація |
| --- | --- |
| Local | `storage.local.basePath`; за замовчуванням `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; необов'язкові `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

Якщо `storage.s3` відсутній, S3 зчитує `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` та `S3_BUCKET` зі змінних середовища. Передавайте облікові дані через
конфігурацію середовища виконання. Локальна ініціалізація розв'язує налаштований шлях відносно
робочого каталогу застосунку без створення файлів. Перша операція зі сховищем
створює та перевіряє кореневий каталог; паралельні операції спільно використовують цю роботу.
Тому невикористаний локальний адаптер залишає файлову систему недоторканою, коли застосунок
обслуговує інший провайдер. Помилка ініціалізації доходить до кожного викликача, що очікує,
і може бути повторена після усунення проблеми зі сховищем.

Ініціалізація S3 створює його клієнт; завершення роботи знищує його. Відповідальність за життєвий цикл
належить Titan, коли адаптер зареєстровано як провайдер модуля. Викликач,
який створює адаптер напряму, повинен керувати його життєвим циклом самостійно.

`exists()` повертає `false` для відсутнього об'єкта. Помилки прав доступу, небезпечні шляхи
та пошкоджені метадані залишаються помилками. Обчислення використаного простору завершується помилкою на недоступних для читання
каталогах, а не повертає на вигляд повний частковий підсумок.
Зберігайте постійні дані поза герметичними середовищами виконання застосунку та власника виконання.

## Операції {#operations}

Передавайте оригінальний ключ об'єкта адаптеру S3 під час копіювання. Такий ключ, як `каталог/a b%20.png`, зберігає і пробіл, і буквальний `%20`. Адаптер самостійно кодує заголовок копіювання.

| Інтерфейс | Методи |
| --- | --- |
| Байти об'єкта та метадані | `put`, `get`, `head`, `exists` |
| Перелік і копіювання | `list`, `copy` |
| Видалення | `delete`, `deleteMany` із помилками для окремих ключів |
| Тимчасова видача | `getSignedUrl` |
| Багаточастинкові завантаження | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Використання | `getStorageInfo` |

`put` приймає Node `Readable` або `Buffer` та `PutOptions`; `get` повертає
потік із метаданими вмісту й підтримує діапазони байтів та умовне читання.
`list` використовує токени продовження і може групувати префікси. Результати копіювання та завантаження
містять ETag і можуть містити ідентифікатор версії бекенду. Не робіть висновків про версіонування з
необов'язкового поля результату.

| Контракт параметрів | Поля |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start, end? }`), `ifNoneMatch`, `ifModifiedSince` |
| `CopyOptions` | `metadataDirective` (`'COPY' \| 'REPLACE'`), `contentType`, `metadata` |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`S3Adapter` кешує результати `getStorageInfo()` протягом `60_000` мс (`STORAGE_INFO_CACHE_TTL`)
і розбиває виклики `deleteMany` на пакети по `1_000` ключів (`S3_DELETE_BATCH`).

### Потокове читання/запис і підписані URL {#streaming-and-signed-urls}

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

### Процес багаточастинкового завантаження {#multipart-upload-flow}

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

Для локального сховища надайте сервісу ексклюзивний доступ на запис до його кореневого каталогу.
Операції з об'єктами відхиляють шляхи, що виходять за межі кореневого каталогу, та символічні посилання нижче
нього. Каталог `.uploads` і допоміжні файли `.meta.json` належать адаптеру.
Курсор переліку належить префіксу та роздільнику, які його сформували.
Сторінка враховує як об'єкти, так і згруповані префікси в ліміті `maxKeys`.

Ідентифікатор багаточастинкового завантаження прив'язаний до його початкового ключа об'єкта. Завершення
перевіряє передані номери частин і ETag та збирає об'єкт у
тій самій файловій системі перед заміною його вмісту. Некоректне підтвердження частини залишає
попередній вміст доступним, а завантажені частини — готовими до повторної спроби.

Використовуйте `listParts`, щоб отримати авторитетні номери частин і ETag від бекенду
перед завершенням багаточастинкового завантаження. Облік локальних багаточастинкових завантажень зберігається в пам'яті
й втрачається при перезапуску процесу; використовуйте надійний бекенд, коли таке обмеження є
неприйнятним. Поведінка підписаних URL локального адаптера також потребує HTTP-маршруту видачі в застосунку. Звітність про використання S3 кешується; вона не є атомарним обмежувачем квот.

## Межі застосунку {#application-boundary}

Визначайте дозволений ключ об'єкта перед викликом адаптера. Забезпечуйте володіння
ресурсом, політику доступу, ліміти завантаження та транзакційні зміни метаданих у
сервісах застосунку. Ніколи не виводьте авторизацію лише з факту успішної
операції зі сховищем. Помилки часткового видалення повинні залишатися видимими для завдань очищення.

Дивіться [межі композиції](../../foundations/composition.md),
[спільну політику доступу](../../auth/access-policy.md) та
[індекс API](../../reference/api-index.mdx) для повного переліку експортованих типів.

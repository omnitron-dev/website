---
id: "uk/titan/modules/storage"
slug: "/uk/docs/titan/modules/storage"
title: "Модуль titan-storage"
description: "Локальне та S3-сховище об'єктів за єдиним контрактом потокового адаптера."
locale: "uk"
canonicalId: "titan/modules/storage"
canonicalSha256: "47f8104d7ea852eb"
---

# Модуль titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` надає `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` та токен ін'єкції `STORAGE_ADAPTER`.
Він відповідає за байти об'єктів і життєвий цикл адаптера. Облікові записи, авторизація,
тенанти, квоти, посилання для спільного доступу та метадані застосунку залишаються в коді самого застосунку.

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

Модуль надає `StorageModule.forRoot({ backend: 's3' | 'local' })` (без
опцій `forRootAsync` або `isGlobal`) і реєструє один вибраний адаптер, використовуючи
залежності конфігурації та логера Titan. Наразі пакет містить залежності S3
SDK; вибір локального бекенда дає змогу уникнути ініціалізації клієнта S3,
але не вилучає ці пакети зі встановлених залежностей. Обидва адаптери реалізують
однаковий серверний потоковий інтерфейс; це не клієнт для завантаження з браузера.

## Конфігурація та життєвий цикл {#configuration-and-lifecycle}

| Бекенд | Конфігурація |
| --- | --- |
| Локальний | `storage.local.basePath`; за замовчуванням `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; необов'язкові `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Якщо `storage.s3` відсутня, S3 зчитує `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` та `S3_BUCKET` зі змінних середовища — усі чотири змінні мають
бути задані, інакше ініціалізація викине помилку. Передавайте облікові дані через
конфігурацію часу виконання. Локальна ініціалізація розв'язує налаштований шлях відносно
робочої директорії застосунку без створення файлів. Перша операція зі сховищем
створює та перевіряє кореневу директорію; конкурентні операції спільно використовують результат цієї підготовки.
Таким чином, невикористовуваний локальний адаптер залишає файлову систему недоторканою, коли застосунок
обслуговує інший провайдер. Помилка ініціалізації передається кожному очікуючому
виклику, і спробу можна повторити після усунення проблеми зі сховищем.

Ініціалізація S3 створює відповідний клієнт, а завершення роботи знищує його. Керування життєвим циклом
належить Titan, коли адаптер зареєстровано як провайдер модуля. Код, що
створює екземпляр адаптера напряму, має самостійно викликати методи його життєвого циклу.

`LocalAdapter.exists()` повертає `false` для відсутнього об'єкта, водночас пропускаючи далі
помилки доступу, небезпечні шляхи та пошкоджені метадані як винятки.
`S3Adapter.exists()` повертає `false` у разі будь-якої помилки `HeadObject` (зокрема збоїв автентифікації,
прав доступу чи мережі), тому викликайте `head()` безпосередньо, коли вам потрібно
відрізнити відсутній об'єкт від помилок транспорту або облікових даних. Підрахунок використаного обсягу
завершується помилкою на недоступних для читання директоріях, а не повертає частковий підсумок
під виглядом повного. Зберігайте постійні дані за межами ізольованих середовищ виконання застосунку та
власника виконання.

## Операції {#operations}

Під час копіювання передавайте S3-адаптеру оригінальний ключ об'єкта. Ключ на кшталт `каталог/a b%20.png` зберігає як пробіл, так і літерал `%20`. Адаптер самостійно кодує заголовок копіювання.

| Категорія | Методи |
| --- | --- |
| Байти об'єкта та метадані | `put`, `get`, `head`, `exists` |
| Перелік і копіювання | `list`, `copy` |
| Видалення | `delete`, `deleteMany` із помилками для окремих ключів |
| Тимчасова видача | `getSignedUrl` |
| Багаточастинкові завантаження | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Використання | `getStorageInfo` |

`put` приймає потік Node `Readable` або `Buffer` та `PutOptions`; `get` повертає
потік із метаданими вмісту й підтримує діапазони байтів та умовне читання.
`list` використовує токени продовження і може групувати префікси. Результати копіювання та завантаження
містять ETag і можуть містити ідентифікатор версії бекенда. Не робіть висновків про підтримку версіонування
лише з наявності необов'язкового поля в результаті.

| Контракт опцій | Поля |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`S3Adapter` кешує результати `getStorageInfo()` на `60_000` мс (`STORAGE_INFO_CACHE_TTL`),
розбиває виклики `deleteMany` на пакети по `1_000` ключів (`S3_DELETE_BATCH`) і
повертає `contentType: ''` у записах `list()` (використовуйте `head()`, щоб отримати збережений тип
вмісту). У `LocalAdapter` метод `put()` обчислює MD5 ETag та ігнорує
`checksumSHA256` / `contentLength`; `get()` викидає `new Error('Not Modified')`
у разі невідповідності умов; `list()` за замовчуванням встановлює `maxKeys` рівним `1000` (викидаючи
`RangeError` для некоректних значень); `uploadPart()` перевіряє `partNumber` у діапазоні `1..10000`; а `getSignedUrl()`
повертає локальний заповнювач URI зі схемою `file` і параметром `?expires=<ms>`.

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

### Сценарій багаточастинкового завантаження {#multipart-upload-flow}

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

Для локального сховища надайте сервісу ексклюзивний доступ на запис до його кореневої директорії.
Операції з об'єктами відхиляють шляхи, що виходять за межі кореневої директорії, а також символічні посилання
всередині неї. Директорія `.uploads` та супутні файли `.meta.json` належать адаптеру.
Курсор переліку прив'язаний до префікса та роздільника, з якими його було отримано.
У ліміт `maxKeys` на сторінці враховуються як об'єкти, так і згруповані префікси.

Ідентифікатор багаточастинкового завантаження прив'язаний до початкового ключа об'єкта. Завершення
перевіряє передані номери частин та ETag і збирає об'єкт
у тій самій файловій системі перед заміною його вмісту. Некоректна квитанція частини залишає
попередній вміст доступним, а завантажені частини — готовими до повторної спроби.

Використовуйте `listParts`, щоб отримати авторитетні номери частин та ETag із бекенда
перед завершенням багаточастинкового завантаження. Локальний облік багаточастинкових завантажень зберігається в пам'яті
та втрачається під час перезапуску процесу; використовуйте надійний бекенд, якщо таке обмеження є
неприйнятним. Поведінка підписаних URL у локальному адаптері також потребує маршруту
HTTP-видачі на рівні застосунку. Звітність про використання S3 кешується; це не атомарний обмежувач квот.

## Межа застосунку {#application-boundary}

Визначайте дозволений ключ об'єкта перед викликом адаптера. Забезпечуйте перевірку права
власності на ресурс, політики доступу, обмежень на завантаження та транзакційних змін метаданих у
сервісах застосунку. Ніколи не виводьте факт авторизації лише з успішного виконання
операції зі сховищем. Часткові помилки видалення мають залишатися видимими для фонових завдань очищення.

Див. [межі композиції](../../foundations/composition.md),
[спільну політику доступу](../../auth/access-policy.md) та
[індекс API](../../reference/api-index.mdx), щоб ознайомитися з повним переліком експортованих типів.

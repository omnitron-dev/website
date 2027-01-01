---
id: "uk/titan/modules/storage"
slug: "/uk/docs/titan/modules/storage"
title: "Модуль titan-storage"
description: "Локальне та S3-сховище об’єктів за єдиним контрактом потокового адаптера."
locale: "uk"
canonicalId: "titan/modules/storage"
canonicalSha256: "882ffdfa6da728d1"
---

# Модуль titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` надає `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` та токен ін’єкції `STORAGE_ADAPTER`.
Він відповідає за байти об’єктів і життєвий цикл адаптера. Записи облікових записів, авторизація,
тенанти, квоти, посилання спільного доступу та метадані застосунку залишаються в коді застосунку.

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
SDK; вибір локального бекенду дозволяє уникнути ініціалізації клієнта S3,
але не видаляє ці пакети зі встановлення. Обидва адаптери реалізують
однаковий серверний потоковий інтерфейс; це не клієнт для завантаження з браузера.

## Конфігурація та життєвий цикл {#configuration-and-lifecycle}

| Бекенд | Конфігурація |
| --- | --- |
| Локальний | `storage.local.basePath`; за замовчуванням `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; необов’язкові `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Якщо `storage.s3` відсутній, S3 зчитує `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` та `S3_BUCKET` із середовища — усі чотири змінні мають
бути задані, інакше ініціалізація викине помилку. Передавайте облікові дані через
конфігурацію часу виконання. Локальна ініціалізація розв’язує налаштований шлях відносно
робочого каталогу застосунку без створення файлів. Перша операція зі сховищем
створює та перевіряє кореневий каталог; конкурентні операції поділяють цю роботу.
Тому невикористаний локальний адаптер залишає файлову систему недоторканою, коли застосунок
обслуговує інший провайдер. Помилка ініціалізації передається кожному очікувальному
викликачу, і операцію можна повторити після усунення проблеми зі сховищем.

Ініціалізація S3 створює клієнт; завершення роботи знищує його. Право власності на життєвий цикл
належить Titan, коли адаптер зареєстровано як провайдер модуля. Викликач,
який створює адаптер безпосередньо, повинен самостійно керувати його життєвим циклом.

І `LocalAdapter.exists()`, і `S3Adapter.exists()` повертають `false` **лише**
для відсутнього об’єкта (`ENOENT` локально; HTTP 404 `NotFound` або `NoSuchKey` у
S3), пропускаючи далі помилки дозволів (403), небезпечні шляхи, збої з’єднання
та неоднозначні помилки. Підрахунок
використаного простору завершується помилкою на каталогах, недоступних для читання, замість повернення нібито
повного часткового підсумку. Зберігайте постійні дані поза ізольованими середовищами виконання застосунку та
виконавця (execution-owner).

## Операції {#operations}

Під час копіювання передавайте адаптеру S3 оригінальний ключ об’єкта. Такий ключ, як `каталог/a b%20.png`, зберігає і пробіл, і літеральне `%20`. Адаптер самостійно кодує заголовок копіювання.

| Поверхня API | Методи |
| --- | --- |
| Байти об’єкта та метадані | `put`, `get`, `head`, `exists` |
| Перелік і копіювання | `list`, `copy` |
| Видалення | `delete`, `deleteMany` із помилками за кожним ключем |
| Тимчасова доставка | `getSignedUrl` |
| Багаточастинні завантаження | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Використання сховища | `getStorageInfo` |

`put` приймає потік Node `Readable` або `Buffer` та `PutOptions`; `get` повертає
потік із метаданими вмісту та підтримує діапазони байтів і умовне читання.
`list` використовує токени продовження (continuation tokens) і може групувати префікси. Результати копіювання та завантаження
містять ETag і можуть містити ідентифікатор версії бекенду. Не робіть висновок про наявність версіонування
лише на основі необов’язкового поля результату.

| Контракт опцій | Поля |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` і `head(key, { signal })` приймають `AbortSignal` як
в `S3Adapter`, так і в `LocalAdapter`: скасування перериває очікувальні запити до SDK або файлової
системи, знищує незатребуваний потік S3 посеред заголовків і зупиняє повернений
потік (включно з читанням діапазонів байтів).

`S3Adapter` кешує результати `getStorageInfo()` на `60_000` мс (`STORAGE_INFO_CACHE_TTL`),
об’єднує конкурентні холодні сканування бакета між викликачами (заповнюючи кеш лише
після повного обходу, повертаючи поверхневі копії та перериваючи активні сканування при
`onDestroy()` або повторній ініціалізації), розбиває виклики `deleteMany` на пакети по `1_000` ключів
(`S3_DELETE_BATCH`), відхиляє відсутні, порожні, циклічні або непрогресивні токени
пагінації S3 у `list()`, `listParts()` і `getStorageInfo()`, а також
повертає `contentType: ''` в елементах `list()` (використовуйте `head()` для отримання збереженого типу
вмісту). Перевіряйте лічильники транспорту читання S3 та черги сокетів HTTP-агента через
`S3Adapter.getReadMetrics(): S3ReadMetrics` (який надає числові `S3ReadCounters`
для `GET`/`HEAD`/`LIST` плюс `pool: { active, idle, queued }`, за винятком
`ListParts` і скасованих очікувань, без ключів, бакетів, ендпоінтів чи заголовків). У `LocalAdapter` метод `put()` обчислює MD5 ETag та ігнорує
`checksumSHA256` / `contentLength`; `get()` викидає `new Error('Not Modified')`
у разі невідповідності умови; `list()` за замовчуванням встановлює `maxKeys` у `1000` (викидаючи
`RangeError` при некоректних значеннях); `uploadPart()` валідує `partNumber` у межах `1..10000`; а `getSignedUrl()`
повертає локальний URI-заповнювач `file` із параметром `?expires=<ms>`.

### Потокове читання/запис і підписані URL-адреси {#streaming-and-signed-urls}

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

### Потік багаточастинного завантаження {#multipart-upload-flow}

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

Для локального сховища надайте сервісу виключний доступ на запис до його кореневого каталогу.
Операції з об’єктами відхиляють шляхи, що виходять за межі кореня, та символічні посилання нижче
нього. Каталог `.uploads` і супутні файли `.meta.json` належать адаптеру.
Курсор переліку прив’язаний до префікса та роздільника, які його видали.
Сторінка враховує як об’єкти, так і згруповані префікси в ліміт `maxKeys`.

Ідентифікатор багаточастинного завантаження прив’язаний до його початкового ключа об’єкта. Завершення
перевіряє надані номери частин і ETag та збирає об’єкт у тій
самій файловій системі перед заміною його вмісту. Невдала квитанція частини залишає
попередній вміст доступним, а завантажені частини — готовими до повторної спроби.

Використовуйте `listParts`, щоб отримати авторитетні номери частин і ETag від бекенду
перед завершенням багаточастинного завантаження. Локальний облік багаточастинних завантажень зберігається в пам’яті
та втрачається при перезапуску процесу; використовуйте надійний (durable) бекенд, якщо таке обмеження є
неприйнятним. Поведінка підписаних URL-адрес локального адаптера також потребує маршруту HTTP-доставки
у застосунку. Звітність про використання S3 кешується; вона не є атомарним обмежувачем квоти.

## Межа застосунку {#application-boundary}

Визначайте дозволений ключ об’єкта перед викликом адаптера. Забезпечуйте право власності
на ресурси, політику доступу, ліміти завантаження та транзакційні зміни метаданих у
сервісах застосунку. Ніколи не виводьте авторизацію лише з успішної
операції зі сховищем. Помилки часткового видалення повинні залишатися видимими для завдань очищення.

Дивіться [межі композиції](../../foundations/composition.md),
[спільну політику доступу](../../auth/access-policy.md) та
[індекс API](../../reference/api-index.mdx) для повного переліку експортованих типів.

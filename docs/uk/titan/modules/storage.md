---
id: "uk/titan/modules/storage"
slug: "/uk/docs/titan/modules/storage"
title: "Модуль titan-storage"
description: "Локальне та S3-сумісне об'єктне сховище за єдиним контрактом потокового адаптера."
locale: "uk"
canonicalId: "titan/modules/storage"
canonicalSha256: "e1a9899d2412659e"
---

# Модуль titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` надає `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `S3Destination`, `S3PutOutcomeUnknownError`,
`S3PutAcknowledgementError`, `StorageModule` та токен ін'єкції
`STORAGE_ADAPTER`. Пакет відповідає за байти об'єктів і життєвий цикл адаптера.
Облікові записи, авторизація, тенанти, квоти, посилання для спільного доступу та
метадані застосунку залишаються в коді застосунку.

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

Модуль надає `StorageModule.forRoot({ backend: 's3' | 'local' })` (без опцій
`forRootAsync` чи `isGlobal`) і реєструє один вибраний адаптер, використовуючи
залежності конфігурації та логера Titan. Наразі пакет містить залежності
S3 SDK; вибір локального бекенду запобігає ініціалізації клієнта S3, але не
видаляє ці пакети зі встановлення. Обидва адаптери реалізують один і той самий
серверний потоковий інтерфейс; це не клієнт для завантаження з браузера.

## Конфігурація та життєвий цикл {#configuration-and-lifecycle}

| Бекенд | Конфігурація |
| --- | --- |
| Локальний | `storage.local.basePath`; за замовчуванням `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; необов'язкові `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Якщо `storage.s3` відсутній, S3 зчитує зі змінних середовища `S3_ENDPOINT`,
`S3_ACCESS_KEY`, `S3_SECRET_KEY` та `S3_BUCKET` — усі чотири змінні мають бути
встановлені, інакше ініціалізація викине виняток. Надавайте облікові дані через
конфігурацію часу виконання. Локальна ініціалізація розв'язує налаштований шлях
відносно робочої директорії застосунку без створення файлів. Перша операція зі
сховищем створює та валідує кореневу директорію; конкурентні операції
розділяють цю роботу. Отже, невикористаний локальний адаптер залишає файлову
систему недоторканою, коли застосунок обслуговує інший провайдер. Невдала
ініціалізація доходить до кожного очікуючого викликача і може бути повторена
після усунення проблеми зі сховищем.

Ініціалізація S3 створює два клієнти SDK, що ділять один пул HTTP-сокетів —
стандартний клієнт із повторними спробами та окремий клієнт з однією спробою для
записів із `singleAttempt: true` — і не логує жодних значень бакета чи
кінцевої точки. `toJSON()` повертає `{ backend: 's3' }`, тому серіалізація
адаптера не може розкрити конфігурацію, облікові дані або клієнтів. `onDestroy()`
знищує обидва клієнти та очищає активне призначення. Керування життєвим циклом
належить Titan, коли адаптер зареєстровано як провайдер модуля. Викликач, який
конструює адаптер напряму, повинен самостійно викликати методи його життєвого
циклу.

### Закріплення призначення S3 {#pinning-an-s3-destination}

Коли операції зі сховищем мають звертатися лише до одного перевіреного бакета
та кінцевої точки — і ніколи до сторонньої кінцевої точки AWS чи зміненої
конфігурації часу виконання — закріпіть `S3Destination` (`endpoint`, `bucket`,
`region`, `forcePathStyle`), завантажений із незалежного довіреного плану:

- `S3Adapter.createVerified(config, logger, expected)` ініціалізує новий адаптер
  і перевіряє його активний маршрут без виконання мережевих викликів,
  знищуючи адаптер у разі невдалої перевірки (викликач усе одно відповідає за
  `onDestroy()`).
- Для адаптера, впровадженого через DI, звузьте тип за допомогою
  `storage instanceof S3Adapter` і викличте `storage.assertDestination(expected)`
  після ініціалізації.
- `endpoint` має бути явним HTTP- або HTTPS-джерелом без облікових даних (без
  userinfo, префікса шляху, рядка запиту чи фрагмента); `bucket`, `region` (за
  замовчуванням `'us-east-1'`) та `forcePathStyle` (за замовчуванням `true`)
  мають точно збігатися.
- Після закріплення проміжне ПЗ перевіряє як поточну конфігурацію, так і
  розв'язаний HTTP-запит (`protocol`, `hostname`, `port` і префікс шляху бакета)
  перед кожним відправленням через SDK — **включно з повторними спробами**,
  `getSignedUrl()` та `getStorageInfo()` (навіть перед поверненням кешованого
  використання).
- Будь-яка невідповідність призначення, некоректний маршрут або дрейф
  конфігурації викидає очищену помилку
  `S3 destination is unavailable or has changed` без витоку облікових даних,
  URL-адрес чи назв бакетів. Закріплений адаптер відхиляє повторну
  ініціалізацію (`onInit()` викидає виняток навіть після `onDestroy()`);
  створіть новий `S3Adapter` після зміни налаштувань або ротації облікових
  даних.

Закріплення перевіряє розв'язаний маршрут запиту відносно вашого очікуваного
плану; воно не може визначити, що стоїть за DNS-іменем або проксі, скасувати
вже відправлений запит чи довести авторизацію викликача.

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

І `LocalAdapter.exists()`, і `S3Adapter.exists()` повертають `false` **лише**
для відсутнього об'єкта (`ENOENT` локально; HTTP 404 `NotFound` або `NoSuchKey`
у S3), пропускаючи далі помилки доступу (403), небезпечні шляхи, збої з'єднання
та неоднозначні помилки. Підрахунок використання завершується помилкою на
недоступних для читання директоріях, замість того щоб повертати на вигляд повний
частковий підсумок. Зберігайте постійні дані поза ізольованими середовищами
виконання застосунку та власника виконання.

## Операції {#operations}

Під час копіювання передавайте адаптеру S3 оригінальний ключ об'єкта. Ключ на
кшталт `каталог/a b%20.png` зберігає як пробіл, так і буквальне `%20`. Адаптер
самостійно кодує заголовок копіювання.

| Група | Методи |
| --- | --- |
| Байти об'єкта та метадані | `put`, `get`, `head`, `exists` |
| Перелік і копіювання | `list`, `copy` |
| Видалення | `delete`, `deleteMany` із поключовими збоями |
| Тимчасова доставка | `getSignedUrl` |
| Багаточастинні завантаження | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Використання | `getStorageInfo` |

`put` приймає Node `Readable` або `Buffer` і `PutOptions`; `get` повертає потік
із метаданими вмісту та підтримує діапазони байтів й умовне читання. `list`
використовує токени продовження та може групувати префікси. Результати копіювання
й завантаження містять ETag і можуть містити ідентифікатор версії бекенду. Не
робіть висновків щодо версіонування за необов'язковим полем результату.

| Контракт опцій | Поля |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` та `head(key, { signal })` приймають `AbortSignal` як у
`S3Adapter`, так і в `LocalAdapter`: переривання скасовує очікувані запити SDK
або файлової системи, знищує незабраний потік S3 посеред заголовків і зупиняє
повернений потік (включно з читанням діапазонів байтів).

`S3Adapter` кешує результати `getStorageInfo()` на `60_000` мс
(`STORAGE_INFO_CACHE_TTL`), об'єднує одночасні холодні сканування бакета між
викликачами (заповнюючи кеш лише після повного обходу, повертаючи поверхневі
копії та перериваючи активні сканування при `onDestroy()` або повторній
ініціалізації), відхиляє відсутні, порожні, циклічні або непрогресивні токени
пагінації S3 у `list()`, `listParts()` і `getStorageInfo()`, а також повертає
`contentType: ''` в елементах `list()` (використовуйте `head()` для отримання
збереженого типу вмісту). Перевіряйте лічильники транспорту читання S3 та черги
сокетів HTTP-агента через `S3Adapter.getReadMetrics(): S3ReadMetrics` (який
надає числові `S3ReadCounters` для `GET`/`HEAD`/`LIST` плюс
`pool: { active, idle, queued }`, за винятком `ListParts` і скасованих
очікувачів, без ключів, бакетів, кінцевих точок або заголовків). У
`LocalAdapter` метод `put()` обчислює MD5 ETag та ігнорує `checksumSHA256`,
`contentLength` і `singleAttempt`; `get()` викидає `new Error('Not Modified')`
при умовній невідповідності; `list()` за замовчуванням встановлює `maxKeys` у
`1000` (викидаючи `RangeError` для некоректних значень); `uploadPart()` валідує
`partNumber` у діапазоні `1..10000`; а `getSignedUrl()` повертає локальний
URI-заглушку схеми `file` із параметром `?expires=<ms>`.

### Завантаження до S3 з однієї спроби {#single-attempt-s3-uploads}

Передавайте `singleAttempt: true` у `PutOptions`, коли завантаження належить до
задачі з контролем ємності або відстеженням ідемпотентності, і S3 SDK не
повинен автоматично повторювати `PutObject`. Адаптер надсилає такий запит через
ізольований клієнт (`maxAttempts: 1`, `followRegionRedirects: false`), не
впливаючи на звичайні PUT-запити, читання, копіювання, багаточастинні
завантаження чи конкурентних викликачів.

- **Попередні відмови перед відправленням або явні відхилення** поширюються без
  змін: помилки валідації, підписування чи закріпленого призначення до
  відправлення в мережу, HTTP `3xx` (включно з `301`/`307` без переходу за
  перенаправленнями), явні `4xx`, окрім `408`, HTTP `507` та `XMinioStorageFull`.
- **Неоднозначні збої після відправлення** (розірвані з'єднання, `408`, `5xx`,
  окрім `507`/`XMinioStorageFull`) викидають `S3PutOutcomeUnknownError`
  (`code: 'S3_PUT_OUTCOME_UNKNOWN'`, `cause` зберігається; `error.key` повертає
  ключ об'єкта, водночас не допускаючи його потрапляння до `error.message` та
  JSON-серіалізації).
- **Відсутній або порожній ETag** за успішного виконання з `singleAttempt: true`
  викидає `S3PutAcknowledgementError` (`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`,
  не є `S3PutOutcomeUnknownError`). Звичайні PUT-запити зберігають попередню
  поведінку повернення `{ etag }`.

Фіксуйте унікальний ключ об'єкта, ідентифікатор операції та очікуваний дайджест
до відправлення, узгоджуйте невизначені результати за допомогою `head(key)` та
`get(key)` на тому самому адаптері й спирайтеся на довговічні докази на рівні
застосунку, замість того щоб трактувати помилку завантаження чи подальше читання
як підтвердження фіксації на рівні застосунку. `singleAttempt` обмежує лише
повторні спроби SDK — він не запобігає повторним викликам із боку клієнта або
повторним спробам проксі.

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

### Підтвердження масового видалення {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` заздалегідь створює знімок і дедуплікує `keys`
(зміна вхідного масиву після виклику не має ефекту; точне буквальне написання
ключів зберігається) та валідує, що кожен елемент є непорожнім рядком, перед
надсиланням будь-якого пакета (`Invalid S3 deletion key`). Ключі надсилаються
пакетами по `1_000` ключів (`S3_DELETE_BATCH`, `Quiet: false`), і кожен
запитаний ключ у кожному пакеті має з'явитися **рівно один раз** серед `Deleted`
і `Errors` із відповідним написанням:

- Відсутні ключі відхиляються з помилкою `Incomplete S3 deletion result`.
- Порожні, дубльовані, суперечливі (одночасно в `Deleted` та `Errors`) або
  сторонні ключі відхиляються з помилкою
  `Unexpected or repeated S3 deletion result`.
- Поключові помилки використовують резервне значення
  `Message || Code || 'Deletion failed'`.

Відхилення негайно зупиняє процес до надсилання будь-якого наступного пакета.
Попередні пакети вже могли видалити об'єкти, тому викликачі повинні звіряти
попередні ключі при відхиленні й усе одно перевіряти `errors`, коли проміс
успішно виконується.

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

### Процес багаточастинного завантаження {#multipart-upload-flow}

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

Для локального сховища надайте сервісу ексклюзивний доступ на запис до його
кореневої директорії. Операції з об'єктами відхиляють шляхи, що виходять за
межі кореня, та символічні посилання під ним. Директорія `.uploads` і
допоміжні файли `.meta.json` належать адаптеру. Курсор переліку належить
префіксу та роздільнику, які його видали. Сторінка враховує як об'єкти, так і
згруповані префікси в ліміті `maxKeys`.

Ідентифікатор багаточастинного завантаження прив'язаний до його початкового
ключа об'єкта. Завершення валідує передані номери частин і ETag та збирає об'єкт
у тій самій файловій системі перед заміною його вмісту. Невідповідне
підтвердження частини залишає попередній вміст доступним, а завантажені частини
готовими до повторної спроби.

Використовуйте `listParts`, щоб отримати авторитетні номери частин і ETag від
бекенду перед завершенням багаточастинного завантаження. Локальний облік
багаточастинних завантажень зберігається в пам'яті та втрачається після
перезапуску процесу; використовуйте довговічний бекенд, коли таке обмеження є
неприйнятним. Поведінка підписаних URL локального адаптера також потребує
HTTP-маршруту доставки в застосунку. Звітність про використання S3 кешується;
вона не є атомарним шлюзом квот.

## Межа відповідальності застосунку {#application-boundary}

Визначайте дозволений ключ об'єкта до виклику адаптера. Забезпечуйте належність
ресурсів, політику доступу, ліміти завантаження та транзакційні зміни
метаданих у сервісах застосунку. Ніколи не виводьте авторизацію лише з факту
успішної операції сховища. Часткові помилки видалення мають залишатися видимими
для задач очищення.

Дивіться [межі композиції](../../foundations/composition.md),
[спільну політику доступу](../../auth/access-policy.md) та
[індекс API](../../reference/api-index.mdx), щоб ознайомитися з повним переліком
експортованих типів.

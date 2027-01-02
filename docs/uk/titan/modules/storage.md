---
id: "uk/titan/modules/storage"
slug: "/uk/docs/titan/modules/storage"
title: "Модуль titan-storage"
description: "Локальне та S3 об'єктне сховище за єдиним контрактом потокового адаптера."
locale: "uk"
canonicalId: "titan/modules/storage"
canonicalSha256: "ea6e54161bc7641f"
---

# Модуль titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` надає `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `S3Destination`, `S3PutOutcomeUnknownError`,
`S3PutAcknowledgementError`, `S3DeleteVersionOutcomeUnknownError`,
`StorageModule` і токен впровадження `STORAGE_ADAPTER`. Пакет відповідає за байти
об'єктів і життєвий цикл адаптера. Облікові записи, авторизація, тенанти, квоти,
посилання для спільного доступу та метадані застосунку залишаються в коді самого
застосунку.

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
параметрів `forRootAsync` або `isGlobal`) і реєструє один вибраний адаптер,
використовуючи залежності конфігурації та логера Titan. Наразі пакет містить
залежності S3 SDK; вибір локального бекенду запобігає ініціалізації клієнта S3,
але не вилучає ці пакети зі встановлення. Обидва адаптери реалізують однаковий
серверний потоковий інтерфейс; це не клієнт для завантаження файлів із браузера.

## Конфігурація та життєвий цикл {#configuration-and-lifecycle}

| Бекенд | Конфігурація |
| --- | --- |
| Local | `storage.local.basePath`; типово `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; необов'язкові `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Якщо `storage.s3` відсутній, S3 зчитує `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` та `S3_BUCKET` зі змінних середовища — усі чотири змінні мають
бути задані, інакше ініціалізація викине виняток. Передавайте облікові дані через
конфігурацію середовища виконання. Локальна ініціалізація розв'язує налаштований
шлях відносно робочого каталогу застосунку без створення файлів. Перша операція
зі сховищем створює та перевіряє кореневий каталог; одночасні операції спільно
використовують цю роботу. Таким чином, невикористаний локальний адаптер залишає
файлову систему недоторканою, коли застосунок обслуговує інший провайдер. Помилка
ініціалізації передається кожному виклику, що очікує, і її можна повторити після
усунення проблеми зі сховищем.

Ініціалізація S3 створює два клієнти SDK зі спільним пулом HTTP-сокетів —
стандартний клієнт із повторними спробами та окремий клієнт для однієї спроби для
записів із `singleAttempt: true` — і не логує жодних значень бакета чи кінцевої
точки. Метод `toJSON()` повертає `{ backend: 's3' }`, тому серіалізація адаптера
не може призвести до витоку конфігурації, облікових даних чи клієнтів.
`onDestroy()` знищує обидва клієнти та очищає активне призначення. Життєвим
циклом керує Titan, коли адаптер зареєстровано як провайдер модуля. Код, який
створює адаптер напряму, повинен самостійно викликати методи його життєвого
циклу.

### Закріплення призначення S3 {#pinning-an-s3-destination}

Коли операції сховища мають звертатися лише до одного перевіреного бакета та
кінцевої точки — і ніколи до зовнішньої кінцевої точки AWS чи зміненої
конфігурації часу виконання — закріпіть `S3Destination` (`endpoint`, `bucket`,
`region`, `forcePathStyle`), завантажений із незалежного довіреного плану:

- `S3Adapter.createVerified(config, logger, expected)` ініціалізує новий
  адаптер і перевіряє його активний маршрут без мережевих викликів, знищуючи
  адаптер у разі невдалої перевірки (виклик `onDestroy()` усе одно залишається
  за викликачем).
- Для адаптера, впровадженого через DI, звузьте тип через `storage instanceof S3Adapter`
  і викличте `storage.assertDestination(expected)` після ініціалізації.
- `endpoint` має бути явним HTTP- або HTTPS-джерелом (origin) без облікових
  даних (без userinfo, префікса шляху, рядка запиту чи фрагмента); `bucket`,
  `region` (типово `'us-east-1'`) і `forcePathStyle` (типово `true`) мають
  збігатися точно.
- Після закріплення проміжне ПЗ перевіряє як поточну конфігурацію, так і
  розв'язаний HTTP-запит (`protocol`, `hostname`, `port` і префікс шляху бакета)
  перед кожним відправленням SDK — **включно з повторними спробами**,
  `getSignedUrl()` та `getStorageInfo()` (навіть перед поверненням кешованого
  обсягу використання). Для одноразового `put(..., { singleAttempt: true })`,
  `head()`, `get()`, `deleteVersionOnce()` та `scanPrefix()` закріплений адаптер
  додатково вимагає однозначних ключів об'єктів (без сегментів із крапками,
  зворотних скісних рис або керівних символів), перевіряє точний серіалізований
  HTTP-метод, екранований шлях, `host`, параметри запиту та відсутність
  `x-amz-copy-source` безпосередньо перед транспортуванням, а також повторно
  перевіряє активне закріплення після повернення (запобігаючи дубльованому
  відправленню в `putOnce` і знищуючи запізнілі відповіді `GET`/`HEAD`, якщо
  відбувся зсув призначення).
- Будь-яка невідповідність призначення, некоректний маршрут або зсув
  конфігурації викидає очищену помилку `S3 destination is unavailable or has changed`
  без витоку облікових даних, URL-адрес чи назв бакетів. Закріплений адаптер
  відхиляє повторну ініціалізацію (`onInit()` викидає виняток навіть після
  `onDestroy()`); створюйте новий `S3Adapter` після зміни налаштувань або
  ротації облікових даних.

Закріплення перевіряє розв'язаний маршрут запиту відносно вашого очікуваного
плану; воно не може визначити, що знаходиться за DNS-іменем або проксі,
скасувати вже відправлений запит або довести авторизацію викликача.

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

Як `LocalAdapter.exists()`, так і `S3Adapter.exists()` повертають `false`
**лише** для відсутнього об'єкта (`ENOENT` локально; HTTP 404 `NotFound` або
`NoSuchKey` у S3), тоді як помилки прав доступу (403), небезпечні шляхи, збої
з'єднання та неоднозначні помилки прокидаються далі. Обчислення обсягу
використання завершується помилкою на недоступних для читання каталогах замість
повернення зовні повного, але насправді часткового підсумку. Зберігайте постійні
дані поза ізольованими середовищами виконання застосунку та власника виконання.

## Операції {#operations}

Під час копіювання передавайте в адаптер S3 початковий ключ об'єкта. Такий ключ, як `каталог/a b%20.png`, зберігає і свій пробіл, і буквальне `%20`. Адаптер самостійно кодує заголовок копіювання.

| Група операцій | Методи |
| --- | --- |
| Байти об'єкта та метадані | `put`, `get`, `head`, `exists` |
| Отримання списку та копіювання | `list`, `copy` |
| Видалення | `delete`, `deleteMany` з помилками для окремих ключів, `deleteVersionOnce` (S3 з версіонуванням) |
| Тимчасове доставлення | `getSignedUrl` |
| Багаточастинкові завантаження | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Використання | `getStorageInfo`, `scanPrefix` (некешована обмежена інвентаризація S3) |

`put` приймає Node-потік `Readable` або `Buffer` і `PutOptions`; `get` повертає потік із метаданими вмісту та підтримує діапазони байтів і умовне читання. `list` використовує маркери продовження та може групувати префікси. Результати копіювання й завантаження містять ETag і можуть містити ідентифікатор версії бекенду. Не робіть висновків про наявність версіонування лише на основі необов'язкового поля результату.

| Контракт параметрів | Поля |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` і `head(key, { signal })` приймають `AbortSignal` як в `S3Adapter`, так і в `LocalAdapter`: переривання скасовує активні запити до SDK або файлової системи, знищує незатребуваний потік S3 посеред читання заголовків і зупиняє повернутий потік (включно з читанням діапазонів байтів).

`S3Adapter` кешує результати `getStorageInfo()` на `60_000` мс (`STORAGE_INFO_CACHE_TTL`), об'єднує паралельні холодні сканування бакета між абонентами (заповнюючи кеш лише після повного обходу, повертаючи неглибокі копії та перериваючи активні сканування під час `onDestroy()` або повторної ініціалізації), відхиляє відсутні, порожні, циклічні або такі, що не просуваються, маркери пагінації S3 в `list()`, `listParts()` і `getStorageInfo()`, а також повертає `contentType: ''` для записів `list()` (для отримання збереженого типу вмісту використовуйте `head()`). Перевіряйте лічильники транспорту читання S3 і черги сокетів HTTP-агента через метод екземпляра `storage.getReadMetrics(): S3ReadMetrics` на ініціалізованому `S3Adapter` (він надає числові `S3ReadCounters` для `GET`/`HEAD`/`LIST`, а також `pool: { active, idle, queued }`, без урахування `ListParts` і скасованих очікувачів, без ключів, бакетів, кінцевих точок або заголовків; викидає помилку у разі виклику до `onInit()`). У `LocalAdapter` метод `put()` обчислює MD5 ETag та ігнорує `checksumSHA256`, `contentLength` і `singleAttempt`; `get()` викидає `new Error('Not Modified')` у разі невідповідності умови; `list()` встановлює значення `maxKeys` за замовчуванням у `1000` (викидаючи `RangeError` для недійсних значень); `uploadPart()` перевіряє `partNumber` у діапазоні `1..10000`; а `getSignedUrl()` повертає локальний URI-заповнювач `file` із `?expires=<ms>`.

### Завантаження в S3 з однією спробою {#single-attempt-s3-uploads}

Передавайте `singleAttempt: true` у `PutOptions`, коли завантаження належить до завдання з контролем місткості або відстеженням ідемпотентності, і S3 SDK не повинен автоматично повторювати `PutObject`. Адаптер надсилає такий запит через свій ізольований клієнт (`maxAttempts: 1`, `followRegionRedirects: false`), не впливаючи на звичайні PUT-запити, читання, копіювання, багаточастинкові завантаження чи паралельні виклики.

- **Явні відхилення або відхилення до відправлення** передаються без змін: помилки валідації, підписування або закріпленого призначення до відправлення в мережу, HTTP `3xx` (включно з `301`/`307` без переходу за перенаправленнями), явні `4xx`, крім `408`, HTTP `507` і `XMinioStorageFull`.
- **Неоднозначні збої після відправлення** (розірвані з'єднання, `408`, `5xx`, крім `507`/`XMinioStorageFull`) викидають `S3PutOutcomeUnknownError` (`code: 'S3_PUT_OUTCOME_UNKNOWN'`, `cause` зберігається; `error.key` повертає ключ об'єкта, не включаючи його до `error.message` та JSON-серіалізації).
- **Відсутній або порожній ETag** за успішного виконання з `singleAttempt: true` викидає `S3PutAcknowledgementError` (`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`, що не є `S3PutOutcomeUnknownError`). Звичайні PUT-запити зберігають наявну поведінку повернення `{ etag }`.

Записуйте унікальний ключ об'єкта, ідентифікатор операції та очікуваний дайджест до відправлення, узгоджуйте невизначені результати за допомогою `head(key)` та `get(key)` на тому самому адаптері й покладайтеся на надійні докази на рівні застосунку, а не сприймайте помилку завантаження чи подальше читання як підтвердження фіксації в застосунку. `singleAttempt` обмежує лише повторні спроби SDK — це не запобігає повторним викликам з боку ініціатора або повторним спробам проксі.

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

### Видалення версії з однією спробою (`deleteVersionOnce`) {#single-attempt-version-deletion}

Для закріпленого бакета S3 з увімкненим версіонуванням викликайте `storage.deleteVersionOnce(expected, key, versionId)`, щоб видалити одну перевірену незмінну версію об'єкта через ізольований клієнт з однією спробою (`maxAttempts: 1`, `followRegionRedirects: false`):

- Відхиляє **до відправлення** (`Invalid S3 version deletion target`), якщо `versionId` порожній, містить лише пробільні символи, недруковані символи або занадто довгий (`> 1024`), дорівнює буквальним `'null'`/`'undefined'`/`'*'` (без урахування регістру), або якщо `key` є неоднозначним (сегменти з крапками, зворотні скісні риски, керувальні символи, `> 1024` байтів UTF-8, недійсний Unicode).
- Перевіряє `expected` щодо активного закріплення, звіряє точний серіалізований метод `DELETE`, хост, екранований шлях і параметр запиту `versionId` (відхиляючи зайві параметри запиту, окрім `x-id=DeleteObject`) безпосередньо перед передаванням у транспорт, і повторно перевіряє активне закріплення після повернення.
- Повертає `{ versionId }` **лише** при HTTP `204` зі збігом `VersionId === versionId` та `!DeleteMarker`. Будь-який інший статус після відправлення, відсутнє або невідповідне підтвердження, зміна призначення чи збій транспорту викидає `S3DeleteVersionOutcomeUnknownError` (`code: 'S3_DELETE_VERSION_OUTCOME_UNKNOWN'`). Ніколи не повторюйте спробу наосліп і не повертайтеся до `delete()` лише за ключем; узгодьте точну пару `(key, versionId)` перед звільненням квоти.

### Обмежена інвентаризація за префіксом (`scanPrefix`) {#bounded-prefix-inventory}

Для звірки квот із поточним станом S3 викликайте `storage.scanPrefix(expected, prefix, { signal, maxPages })` на закріпленому `S3Adapter`. На відміну від `getStorageInfo()`, `scanPrefix` ніколи не долучається до 60-секундного кешу використання:

- Перевіряє непорожній коректний `prefix` (`<= 1024` байтів UTF-8) та безпечне ціле `maxPages >= 1` (`Invalid S3 prefix scan bounds`), а також перевіряє точний серіалізований `GET`-запит `ListObjectsV2` (`list-type=2`, `max-keys=1000`, `prefix`, `continuation-token`, без `delimiter` чи зайвих параметрів) на кожній сторінці.
- Забезпечує суворий порядок ключів за байтами UTF-8 і явно завершується з помилкою за відсутніх, від'ємних або небезпечних розмірів, наявності `CommonPrefixes`, повторюваних ключів чи неповної / перевищеної пагінації (`Incomplete or inconsistent S3 prefix page`, `Invalid S3 prefix object`, `Unordered S3 prefix objects`, `S3 prefix scan exceeded its page limit`), повертаючи `{ usedBytes, objectCount }` лише після перевірки останньої сторінки.

### Підтвердження масового видалення {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` створює знімок і виконує дедуплікацію `keys` заздалегідь (зміна вхідного масиву після виклику не має жодного ефекту; точне буквальне написання ключів зберігається) та перевіряє, що кожен елемент є непорожнім рядком перед надсиланням будь-якого пакета (`Invalid S3 deletion key`). Ключі надсилаються пакетами по `1_000` ключів (`S3_DELETE_BATCH`, `Quiet: false`), і кожен запитаний ключ у кожному пакеті має з'явитися **рівно один раз** серед `Deleted` та `Errors` із точним збігом написання:

- Відсутні ключі призводять до відхилення з помилкою `Incomplete S3 deletion result`.
- Порожні, продубльовані, суперечливі (одночасно в `Deleted` і `Errors`) або сторонні ключі призводять до відхилення з помилкою `Unexpected or repeated S3 deletion result`.
- Помилки для окремих ключів використовують резервне значення `Message || Code || 'Deletion failed'`.

Відхилення негайно зупиняє процес до надсилання будь-якого наступного пакета. Попередні пакети вже могли видалити об'єкти, тому у разі відхилення ініціатори виклику повинні узгодити попередні ключі й завжди перевіряти `errors`, коли проміс успішно завершується.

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

### Потік багаточастинкового завантаження {#multipart-upload-flow}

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

Для локального сховища надайте сервісу виключний доступ на запис до його кореневого каталогу. Операції з об'єктами відхиляють шляхи, що виходять за межі кореня, та символічні посилання під ним. Каталог `.uploads` і супутні файли `.meta.json` належать адаптеру. Курсор списку належить префіксу та роздільнику, які його видали. Сторінка враховує в `maxKeys` як об'єкти, так і згруповані префікси.

Ідентифікатор багаточастинкового завантаження прив'язаний до свого початкового ключа об'єкта. Завершення перевіряє надані номери частин і ETag та збирає об'єкт у тій самій файловій системі перед заміною його вмісту. Некоректне підтвердження частини залишає попередній вміст доступним, а завантажені частини — готовими до повторної спроби.

Використовуйте `listParts`, щоб отримати авторитетні номери частин та ETag від бекенду перед завершенням багаточастинкового завантаження. Облік локальних багаточастинкових завантажень ведеться в пам'яті й втрачається після перезапуску процесу; використовуйте надійний бекенд, якщо таке обмеження неприйнятне. Поведінка підписаних URL локального адаптера також потребує маршруту доставлення по HTTP у застосунку. Звітування про використання S3 кешується; це не атомарний шлюз квот.

## Межа застосунку {#application-boundary}

Визначайте дозволений ключ об'єкта перед викликом адаптера. Забезпечуйте володіння ресурсами, політику доступу, обмеження завантаження та транзакційні зміни метаданих у сервісах застосунку. Ніколи не виводьте авторизацію лише з успішної операції сховища. Помилки часткового видалення повинні залишатися видимими для завдань очищення.

Повні експортовані типи дивіться в [межах композиції](../../foundations/composition.md), [спільній політиці доступу](../../auth/access-policy.md) та [індексі API](../../reference/api-index.mdx).

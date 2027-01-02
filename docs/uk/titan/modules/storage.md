---
id: "uk/titan/modules/storage"
slug: "/uk/docs/titan/modules/storage"
title: "Модуль titan-storage"
description: "Локальне та S3-сумісне об’єктне сховище за єдиним потоковим контрактом адаптера."
locale: "uk"
canonicalId: "titan/modules/storage"
canonicalSha256: "080af754aee4f108"
---

# Модуль titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` надає `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `S3Destination`, `S3PutOutcomeUnknownError`,
`S3PutAcknowledgementError`, `S3DeleteVersionOutcomeUnknownError`,
`StorageModule` та токен ін’єкції `STORAGE_ADAPTER`. Пакет відповідає за байти
об’єктів і життєвий цикл адаптера. Записи облікових записів, авторизація,
тенанти, квоти, посилання спільного доступу та метадані застосунку залишаються
в коді самого застосунку.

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

Модуль надає метод `StorageModule.forRoot({ backend: 's3' | 'local' })` (без
опцій `forRootAsync` чи `isGlobal`) і реєструє один обраний адаптер,
використовуючи залежності конфігурації та логера Titan. Наразі пакет містить
залежності S3 SDK; вибір локального бекенда запобігає ініціалізації клієнта S3,
але не видаляє ці пакети зі встановлення. Обидва адаптери реалізують однаковий
серверний потоковий інтерфейс; це не клієнт для завантаження файлів із браузера.

## Конфігурація та життєвий цикл {#configuration-and-lifecycle}

| Бекенд | Конфігурація |
| --- | --- |
| Local | `storage.local.basePath`; за замовчуванням `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; необов’язкові `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Якщо `storage.s3` відсутня, S3 зчитує `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` та `S3_BUCKET` зі змінних середовища — усі чотири змінні
мають бути задані, інакше ініціалізація викине виняток. Передавайте облікові
дані через конфігурацію часу виконання. Локальна ініціалізація визначає
налаштований шлях відносно робочої директорії застосунку без створення файлів.
Перша операція зі сховищем створює та перевіряє кореневу директорію; паралельні
операції спільно використовують цю роботу. Тож невикористаний локальний адаптер
залишає файлову систему недоторканою, коли застосунок обслуговує інший
провайдер. Помилка ініціалізації передається кожному очікуючому виклику й може
бути повторена після усунення проблеми зі сховищем.

Ініціалізація S3 створює два клієнти SDK зі спільним пулом HTTP-сокетів —
стандартний клієнт із повторними спробами та окремий клієнт однієї спроби для
операцій запису з `singleAttempt: true` — і не записує в журнал значення бакета
або ендпойнта. `toJSON()` повертає `{ backend: 's3' }`, тож серіалізація
адаптера не може розкрити конфігурацію, облікові дані чи клієнти. `onDestroy()`
знищує обидва клієнти й очищає активний пункт призначення. Коли адаптер
зареєстровано як провайдер модуля, життєвим циклом керує Titan. Код, що
створює адаптер безпосередньо, має сам викликати методи його життєвого циклу.

### Закріплення пункту призначення S3 {#pinning-an-s3-destination}

Коли операції зі сховищем мають звертатися лише до одного перевіреного бакета й
ендпойнта — і ніколи до фонового ендпойнта AWS чи зміненої конфігурації часу
виконання — закріпіть `S3Destination` (`endpoint`, `bucket`, `region`,
`forcePathStyle`), завантажений із незалежного довіреного плану:

- `S3Adapter.createVerified(config, logger, expected)` ініціалізує новий
  адаптер і перевіряє його активний маршрут без мережевих викликів, знищуючи
  адаптер у разі невдалої перевірки (відповідальність за виклик `onDestroy()`
  усе одно залишається за викликачем).
- Для адаптера, впровадженого через DI, звузьте тип через `storage instanceof S3Adapter`
  і викличте `storage.assertDestination(expected)` після ініціалізації.
- `endpoint` має бути явним HTTP- або HTTPS-origin без облікових даних (без
  userinfo, префікса шляху, рядка запиту чи фрагмента); `bucket`, `region`
  (за замовчуванням `'us-east-1'`) і `forcePathStyle` (за замовчуванням `true`)
  мають збігатися точно.
- Після закріплення проміжне програмне забезпечення перевіряє як поточну
  конфігурацію, так і сформований HTTP-запит (`protocol`, `hostname`, `port` та
  префікс шляху бакета) перед кожним відправленням через SDK — **включно з
  повторними спробами**, `getSignedUrl()` та `getStorageInfo()` (навіть перед
  поверненням кешованого обсягу використання). Для одноразового запису
  `put(..., { singleAttempt: true })`, а також `head()`, `get()`,
  `deleteVersionOnce()` та `scanPrefix()`, закріплений адаптер додатково
  забезпечує однозначність ключів об’єктів (без сегментів із крапками,
  зворотних слешів або керівних символів), перевіряє точний серіалізований
  HTTP-метод, екранований шлях, `host`, параметри запиту та відсутність
  `x-amz-copy-source` безпосередньо перед передачею через транспорт, а також
  повторно перевіряє активне закріплення під час повернення (запобігаючи
  повторному відправленню в `putOnce` і знищуючи пізні відповіді `GET`/`HEAD`
  у разі зміщення пункту призначення).
- Будь-яка невідповідність пункту призначення, недійсний маршрут або зміщення
  конфігурації викидає очищену помилку `S3 destination is unavailable or has changed`
  без витоку облікових даних, URL-адрес або назв бакетів. Закріплений адаптер
  відхиляє повторну ініціалізацію (`onInit()` викидає виняток навіть після
  `onDestroy()`); створіть новий `S3Adapter` після зміни параметрів або ротації
  облікових даних.

Закріплення перевіряє сформований маршрут запиту на відповідність вашому
очікуваному плану; воно не може визначити, що стоїть за DNS-іменем або проксі,
скасувати вже відправлений запит чи підтвердити авторизацію викликача.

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
для відсутнього об’єкта (`ENOENT` локально; HTTP 404 `NotFound` або `NoSuchKey`
у S3), пропускаючи далі помилки доступу (403), небезпечні шляхи, збої з’єднання
та неоднозначні помилки. Підрахунок використання завершується помилкою на
нечитабельних директоріях, замість того щоб повертати на вигляд повний
частковий підсумок. Зберігайте постійні дані поза ізольованими середовищами
виконання застосунку та власника виконання.

## Операції {#operations}

Під час копіювання передавайте адаптеру S3 початковий ключ об'єкта. Ключ на кшталт `каталог/a b%20.png` зберігає як пробіл, так і літеральне `%20`. Адаптер самостійно кодує заголовок копіювання.

| Категорія | Методи |
| --- | --- |
| Байти й метадані об'єкта | `put`, `get`, `head`, `exists` |
| Отримання списку та копіювання | `list`, `copy` |
| Видалення | `delete`, `deleteMany` із помилками для окремих ключів, `deleteVersionOnce` (S3 з версіонуванням) |
| Тимчасова видача | `getSignedUrl` |
| Багаточастинкове завантаження | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Використання | `getStorageInfo`, `scanPrefix` (некешована обмежена інвентаризація S3) |

`put` приймає Node `Readable` або `Buffer` та `PutOptions`; `get` повертає
потік із метаданими вмісту й підтримує діапазони байтів та умовне читання.
`list` використовує токени продовження та може групувати префікси. Результати
копіювання й завантаження містять ETag і можуть містити ідентифікатор версії
бекенду. Не робіть висновків про наявність версіонування за опційним полем
результату.

| Контракт параметрів | Поля |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` і `head(key, { signal })` приймають `AbortSignal` як у
`S3Adapter`, так і в `LocalAdapter`: скасування перериває очікувані запити до
SDK або файлової системи, знищує незатребуваний потік S3 під час передачі
заголовків і зупиняє повернутий потік (включно з читанням діапазонів байтів).

`S3Adapter` кешує результати `getStorageInfo()` протягом `60_000` мс (`STORAGE_INFO_CACHE_TTL`),
об'єднує одночасні холодні сканування бакета між викликачами (заповнюючи кеш
лише після повного обходу, повертаючи поверхневі копії та перериваючи активні
сканування під час `onDestroy()` або повторної ініціалізації), відхиляє відсутні,
порожні, циклічні або не просуваючі вперед токени пагінації S3 у `list()`,
`listParts()` і `getStorageInfo()`, а також повертає `contentType: ''` для
записів `list()` (використовуйте `head()`, щоб отримати збережений тип вмісту).
Переглядати транспортні лічильники читання S3 та черги сокетів HTTP-агента
можна через метод екземпляра `storage.getReadMetrics(): S3ReadMetrics` на
ініціалізованому `S3Adapter` (він надає числові значення `S3ReadCounters` для
`GET`/`HEAD`/`LIST`, а також `pool: { active, idle, queued }`, не враховуючи
`ListParts` і скасованих очікувань у черзі, без ключів, бакетів, кінцевих точок
чи заголовків; викидає виняток у разі виклику до `onInit()`). У `LocalAdapter`
метод `put()` обчислює MD5 ETag та ігнорує `checksumSHA256`, `contentLength` і
`singleAttempt`; `get()` викидає `new Error('Not Modified')` при невідповідності
умови; `list()` встановлює `maxKeys` за замовчуванням у `1000` (викидаючи
`RangeError` при некоректних значеннях); `uploadPart()` перевіряє `partNumber` у
діапазоні `1..10000`; а `getSignedUrl()` повертає заповнювач локального `file`
URI із параметром `?expires=<ms>`.

### Односпробні завантаження в S3 {#single-attempt-s3-uploads}

Передавайте `singleAttempt: true` у `PutOptions`, коли завантаження належить до
завдання з контролем місткості або відстеженням ідемпотентності, і S3 SDK не
повинен автоматично повторювати `PutObject`. Адаптер надсилає такий запит через
ізольований клієнт (`maxAttempts: 1`, `followRegionRedirects: false`), не
впливаючи на звичайні операції PUT, читання, копіювання, багаточастинкові
завантаження чи паралельних викликачів.

- **Відхилення до відправлення або явні відмови** передаються без змін: помилки
  валідації, підписування або закріпленого призначення до відправлення в мережу,
  HTTP `3xx` (включно з `301`/`307` без переходу за перенаправленнями), явні
  `4xx`, крім `408`, HTTP `507` та `XMinioStorageFull`.
- **Неоднозначні збої після відправлення** (розірвані з'єднання, `408`, `5xx`,
  окрім `507`/`XMinioStorageFull`) викидають `S3PutOutcomeUnknownError`
  (`code: 'S3_PUT_OUTCOME_UNKNOWN'`, `cause` зберігається; `error.key` повертає
  ключ об'єкта, не додаючи його до `error.message` та JSON-серіалізації).
- **Відсутній або порожній ETag** при успішній відповіді з
  `singleAttempt: true` викидає `S3PutAcknowledgementError`
  (`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`, не є `S3PutOutcomeUnknownError`).
  Звичайні запити PUT зберігають наявну поведінку з поверненням `{ etag }`.

Фіксуйте унікальний ключ об'єкта, ідентифікатор операції та очікуваний дайджест
до відправлення, звіряйте невизначені результати за допомогою `head(key)` і
`get(key)` на тому самому адаптері та покладайтеся на надійні свідчення на рівні
застосунку, а не сприймайте помилку завантаження або подальше читання як доказ
фіксації в застосунку. `singleAttempt` обмежує лише повторні спроби SDK — він не
запобігає повторним викликам із боку викликача чи повторним спробам проксі.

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

### Односпробне видалення версії (`deleteVersionOnce`) {#single-attempt-version-deletion}

У закріпленому бакеті S3 з увімкненим версіонуванням викликайте
`storage.deleteVersionOnce(expected, key, versionId)`, щоб видалити одну
перевірену незмінну версію об'єкта через ізольований односпробний клієнт
(`maxAttempts: 1`, `followRegionRedirects: false`):

- Відхиляє **до відправлення** (`Invalid S3 version deletion target`) порожні,
  пробільні, недруковані або надто довгі (`> 1024`) `versionId`, літерали
  `'null'`/`'undefined'`/`'*'` (без урахування регістру), а також неоднозначні
  `key` (сегменти з крапками, зворотні слеші, керівні символи, `> 1024` байтів
  UTF-8, некоректний Unicode).
- Звіряє `expected` з активним закріпленням, перевіряє точний серіалізований
  метод `DELETE`, хост, екранований шлях і рядок запиту `versionId` (відхиляючи
  зайві параметри запиту, окрім `x-id=DeleteObject`) безпосередньо перед
  транспортуванням, а також повторно перевіряє активне закріплення після
  повернення.
- Повертає `{ versionId }` **лише** при HTTP `204` із відповідним
  `VersionId === versionId` та `!DeleteMarker`. Будь-який інший статус після
  відправлення, відсутнє чи невідповідне підтвердження, зміна призначення або
  транспортний збій викидає `S3DeleteVersionOutcomeUnknownError`
  (`code: 'S3_DELETE_VERSION_OUTCOME_UNKNOWN'`). Ніколи не повторюйте запит
  наосліп і не переходьте до `delete()` лише за ключем; звірте точну пару
  `(key, versionId)` перед вивільненням квоти.

### Обмежена інвентаризація префікса (`scanPrefix`) {#bounded-prefix-inventory}

Для звіряння квот з актуальним станом S3 викликайте
`storage.scanPrefix(expected, prefix, { signal, maxPages })` на закріпленому
`S3Adapter`. На відміну від `getStorageInfo()`, `scanPrefix` ніколи не
використовує 60-секундний кеш споживання:

- Перевіряє непорожній коректно сформований `prefix` (`<= 1024` байтів UTF-8) та
  безпечне ціле число `maxPages >= 1` (`Invalid S3 prefix scan bounds`), а також
  верифікує точний серіалізований `GET`-запит `ListObjectsV2` (`list-type=2`,
  `max-keys=1000`, `prefix`, `continuation-token`, без `delimiter` або зайвих
  параметрів) на кожній сторінці.
- Вимагає HTTP `200` (`$metadata.httpStatusCode === 200`, відхиляючи часткові
  відповіді на кшталт `206`), відхиляє відповіді з непорожнім `StartAfter` або
  `Delimiter`, щоб часткові чи обмежені знизу списки не могли підтвердити
  порожній префікс до розрахунку квоти сховища, контролює суворий порядок ключів
  за байтами UTF-8 і явно завершується помилкою в разі відсутніх, від'ємних або
  небезпечних розмірів, наявності `CommonPrefixes`, повторюваних ключів чи
  неповної / перевищеної пагінації (`Incomplete or inconsistent S3 prefix page`,
  `Invalid S3 prefix object`, `Unordered S3 prefix objects`,
  `S3 prefix scan exceeded its page limit`), повертаючи
  `{ usedBytes, objectCount }` лише після верифікації останньої сторінки.

### Підтвердження масового видалення {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` заздалегідь створює знімок і дедуплікує `keys`
(зміна вхідного масиву після виклику не має ефекту; точне літеральне написання
ключів зберігається) та перевіряє, щоб кожен елемент був непорожнім рядком перед
надсиланням будь-якого пакета (`Invalid S3 deletion key`). Ключі надсилаються
пакетами по `1_000` ключів (`S3_DELETE_BATCH`, `Quiet: false`), і кожен запитаний
ключ у кожному пакеті має зустрічатися **рівно один раз** серед `Deleted` та
`Errors` із відповідним написанням:

- Відсутні ключі викликають відхилення з помилкою `Incomplete S3 deletion result`.
- Порожні, дубльовані, суперечливі (одночасно в `Deleted` і `Errors`) або
  сторонні ключі викликають відхилення з помилкою
  `Unexpected or repeated S3 deletion result`.
- Помилки для окремих ключів використовують резервне повідомлення
  `Message || Code || 'Deletion failed'`.

Відхилення зупиняє виконання негайно до надсилання будь-якого наступного пакета.
Попередні пакети вже могли видалити об'єкти, тому викликачі повинні звіряти
попередні ключі в разі відхилення й усе одно перевіряти `errors` щоразу, коли
проміс завершується успішно.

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

Для локального сховища надайте сервісу ексклюзивний доступ на запис до його
кореневої директорії. Операції з об'єктами відхиляють шляхи, що виходять за межі
кореня, та символічні посилання всередині нього. Директорія `.uploads` і
допоміжні файли `.meta.json` належать адаптеру. Курсор списку прив'язаний до
префікса й роздільника, для яких його було видано. Сторінка враховує як
об'єкти, так і згруповані префікси в межах `maxKeys`.

Ідентифікатор багаточастинкового завантаження прив'язаний до початкового ключа
об'єкта. Завершення перевіряє передані номери частин і ETag та збирає об'єкт у
тій самій файловій системі перед заміною його вмісту. Некоректне підтвердження
частини залишає попередній вміст доступним, а завантажені частини — готовими до
повторної спроби.

Використовуйте `listParts`, щоб отримати авторитетні номери частин і ETag
бекенду перед завершенням багаточастинкового завантаження. Локальний облік
багаточастинкових завантажень зберігається в пам'яті та втрачається при
перезапуску процесу; використовуйте надійний постійний бекенд, якщо таке
обмеження є неприйнятним. Механізм підписаних URL-адрес локального адаптера
також потребує HTTP-маршруту видачі на рівні застосунку. Звітність про
використання S3 кешується; вона не є атомарним обмежувачем квоти.

## Межа застосунку {#application-boundary}

Визначайте дозволений ключ об'єкта до виклику адаптера. Забезпечуйте перевірку
права власності на ресурс, політики доступу, обмеження на завантаження та
транзакційні зміни метаданих у сервісах застосунку. Ніколи не робіть висновок
про авторизацію лише на підставі успішної операції зі сховищем. Часткові
помилки видалення мають залишатися видимими для завдань очищення.

Повний перелік експортованих типів дивіться в розділах
[межі композиції](../../foundations/composition.md),
[спільна політика доступу](../../auth/access-policy.md) та
[індексі API](../../reference/api-index.mdx).

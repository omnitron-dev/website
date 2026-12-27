---
id: "uk/titan/modules/storage"
slug: "/uk/docs/titan/modules/storage"
title: "Модуль titan-storage"
description: "Локальне та S3-сховище об'єктів за єдиним контрактом потокового адаптера."
locale: "uk"
canonicalId: "titan/modules/storage"
canonicalSha256: "ef5a8cc8e212e2c4"
---

# Модуль titan-storage {#titan-storage}

Пакет `@omnitron-dev/titan-storage` надає `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` та токен впровадження `STORAGE_ADAPTER`.
Він відповідає за байти об'єктів і життєвий цикл адаптера. Записи облікових записів, авторизація,
тенанти, квоти, посилання для спільного доступу та метадані застосунку залишаються в коді застосунку.

```ts
import { StorageModule } from '@omnitron-dev/titan-storage';

const storage = StorageModule.forRoot({ backend: 'local' });
// Include `storage` in the application's module imports.
```

Модуль реєструє один вибраний адаптер, використовуючи залежності конфігурації та логера Titan. Наразі пакет містить залежності S3 SDK; вибір
локального бекенду дозволяє уникнути ініціалізації S3-клієнта, але не видаляє ці
пакети з установлення. Обидва адаптери реалізують однаковий серверний
потоковий інтерфейс; це не клієнт для завантаження з браузера.

## Конфігурація та життєвий цикл {#configuration-and-lifecycle}

| Бекенд | Конфігурація |
| --- | --- |
| Локальний | `storage.local.basePath`; за замовчуванням `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; необов'язкові `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

Якщо `storage.s3` відсутній, S3 зчитує `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` та `S3_BUCKET` зі змінних середовища. Передавайте облікові дані через
конфігурацію часу виконання. Локальна ініціалізація визначає налаштований шлях відносно
робочого каталогу застосунку без створення файлів. Перша операція зі сховищем
створює та перевіряє кореневий каталог; паралельні операції спільно використовують цю роботу.
Таким чином, невикористаний локальний адаптер залишає файлову систему недоторканою, коли
застосунок обслуговує інший провайдер. Помилка ініціалізації передається кожному
викликачу, який очікує, і може бути повторена після усунення проблеми зі сховищем.

Ініціалізація S3 створює клієнт; завершення роботи знищує його. Відповідальність за життєвий цикл
належить Titan, коли адаптер зареєстровано як провайдер модуля. Викликач, який
створює адаптер напряму, повинен керувати його життєвим циклом самостійно.

Метод `exists()` повертає `false` для відсутнього об'єкта. Помилки прав доступу, небезпечні шляхи
та пошкоджені метадані залишаються помилками. Обчислення використання завершується помилкою на недоступних для читання
каталогах, а не повертає на вигляд повний частковий підсумок.
Зберігайте постійні дані поза ізольованими середовищами виконання застосунку та виконавця.

## Операції {#operations}

Під час копіювання передавайте S3-адаптеру оригінальний ключ об'єкта. Такий ключ, як `каталог/a b%20.png`, зберігає і пробіл, і літеральний `%20`. Адаптер самостійно кодує заголовок копіювання.

| Інтерфейс | Методи |
| --- | --- |
| Байти та метадані об'єкта | `put`, `get`, `head`, `exists` |
| Перелік і копіювання | `list`, `copy` |
| Видалення | `delete`, `deleteMany` із помилками для окремих ключів |
| Тимчасова доставка | `getSignedUrl` |
| Багаточастинкові завантаження | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Використання | `getStorageInfo` |

Метод `put` приймає Node `Readable` або `Buffer` і `PutOptions`; `get` повертає
потік із метаданими вмісту та підтримує діапазони байтів і умовне читання.
Метод `list` використовує токени продовження та може групувати префікси. Результати копіювання та завантаження
містять ETag і можуть містити ідентифікатор версії бекенду. Не робіть висновків про підтримку версіонування з
наявності необов'язкового поля результату.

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

Для локального сховища надайте сервісу ексклюзивний доступ на запис до його кореневого каталогу.
Операції з об'єктами відхиляють шляхи, що виходять за межі кореневого каталогу, та символічні посилання всередині
нього. Каталог `.uploads` і супутні файли `.meta.json` належать адаптеру.
Курсор переліку прив'язаний до префікса та роздільника, які його створили.
Сторінка враховує як об'єкти, так і згруповані префікси в ліміті `maxKeys`.

Ідентифікатор багаточастинкового завантаження прив'язаний до його початкового ключа об'єкта. Завершення
перевіряє передані номери частин та ETag і збирає об'єкт у
тій самій файловій системі перед заміною його вмісту. Некоректні дані про частину залишають
попередній вміст доступним, а завантажені частини — готовими до повторної спроби.

Використовуйте `listParts`, щоб отримати авторитетні номери частин та ETag від бекенду
перед завершенням багаточастинкового завантаження. Локальний облік багаточастинкових завантажень зберігається в пам'яті
та втрачається після перезапуску процесу; використовуйте надійний бекенд, якщо таке обмеження
неприйнятне. Поведінка підписаних URL-адрес локального адаптера також потребує маршруту HTTP-доставки
у застосунку. Звітування про використання S3 кешується; воно не є атомарним обмежувачем квот.

## Межа застосунку {#application-boundary}

Визначайте дозволений ключ об'єкта перед викликом адаптера. Забезпечуйте
право власності на ресурси, політику доступу, ліміти завантаження та транзакційні зміни метаданих у
сервісах застосунку. Ніколи не виводьте авторизацію лише з успішної
операції зі сховищем. Часткові помилки видалення мають залишатися видимими для завдань очищення.

Дивіться [межі композиції](../../foundations/composition.md),
[спільну політику доступу](../../auth/access-policy.md) та
[індекс API](../../reference/api-index.mdx), щоб переглянути повний перелік експортованих типів.

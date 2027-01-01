---
id: "uk/frontend/prism/http"
slug: "/uk/docs/frontend/prism/http"
title: "HTTP-клієнт"
description: "Типізовані REST-запити, скасування, перехоплювачі та явні повторні спроби."
locale: "uk"
canonicalId: "frontend/prism/http"
canonicalSha256: "3a435ec791ebd255"
---

# HTTP-клієнт {#http-client}

`@omnitron-dev/prism/http` надає `createHttpClient` і спільний екземпляр `http`
для звичайних HTTP API. Він відокремлений від RPC-клієнта Netron.
Використовуйте його для REST-ендпоінтів і завантажень; для іменованих
RPC-сервісів використовуйте
[прив'язки Netron у Prism](./index.md#netron-integration--omnitron-devprismnetron).

## Виконання запиту {#make-a-request}

```typescript
import { createHttpClient } from '@omnitron-dev/prism/http';

const api = createHttpClient({
  baseUrl: '/api',
  timeout: 10_000,
  retry: { maxRetries: 0 },
});

interface Profile { id: string; displayName: string }
const response = await api.get<Profile>('/profile');
console.log(response.data.displayName, response.status);
```

Результатом є `HttpResponse<T>` із полями `data`, `status`, `statusText`,
`headers` (нормалізованими до ключів у нижньому регістрі) та вихідним `config`.
Параметр типу описує очікуване корисне навантаження; він не валідує JSON під час виконання.
Перевіряйте недовірені дані на межі застосунку.

Дані запиту `data` завжди серіалізуються за допомогою `JSON.stringify` — `FormData`, `Blob`,
`URLSearchParams` і сирі рядкові тіла запитів не передаються без змін (для multipart-завантажень
або бінарних тіл запитів використовуйте нативний `fetch`). Автоматична перевірка
`Content-Type: application/json` перевіряє `headers['content-type']` у нижньому регістрі.
Якщо `responseType` має значення `'json'`, нечитабельне або не-JSON тіло відповіді тепер
відхиляється з помилкою `HttpError`, яка містить HTTP-статус (ніколи не повертаючи мовчки
`data: null` і ніколи не повторюючи відповідь 2xx).

## Інтерфейс запитів {#request-surface}

| Метод | Аргументи |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL та необов'язкова конфігурація запиту |
| `post`, `put`, `patch` | URL, тіло запиту та необов'язкова конфігурація запиту |
| `request` | Повний об'єкт `HttpRequestConfig` |
| `extend` | Створює ще один клієнт з об'єднаною конфігурацією |
| `getConfig` | Зчитує поточну конфігурацію клієнта |

`createHttpClient` приймає `baseUrl`, `headers`, `timeout` (типово `30_000` мс),
`retry`, `withCredentials` (типово `false`, що відповідає `credentials: 'same-origin'`),
а також початкові `requestInterceptors`, `responseInterceptors` та `errorInterceptors`.
Конфігурація окремого запиту (`HttpRequestConfig`) додає `params` для query-параметрів,
`headers`, `responseType` (`json`, `text`, `blob` або `arraybuffer`),
`rawResponse` (пропустити розбір відповіді) та `tags` (метадані сторони, що викликає).
Налаштовуйте політики CORS та CSRF на сервері щоразу, коли `withCredentials: true` використовується для крос-доменних запитів.
`extend()` робить знімок поточних перехоплювачів батьківського клієнта та виконує поверхневе злиття
`headers` (глибоке злиття вкладених параметрів `retry` не виконується).

## Скасування роботи під час звільнення ресурсів {#cancel-work-on-disposal}

```typescript
const controller = new AbortController();
const pending = api.get('/reports', { signal: controller.signal });
// On navigation or component cleanup:
controller.abort();
try {
  await pending;
} catch (error) {
  // Distinguish cancellation from an actionable request failure.
}
```

`HttpError` є інтерфейсом TypeScript, а не класом часу виконання (звужуйте перехоплені
значення за допомогою `err instanceof Error && err.name === 'HttpError'`), і містить
необов'язкові поля `status`, `statusText`, `data`, `headers`, `cancelled` і `timeout`,
а також `config` запиту. І `signal`, і `timeout` залишаються активними
під час читання тіла відповіді та під час очікування затримок між повторними спробами. Мережевий збій може не мати HTTP-статусу.
Звужуйте тип перехопленого значення перед читанням цих властивостей.

## Перехоплювачі та повторні спроби {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` та `addErrorInterceptor`
повертають функції для їх видалення. Встановлюйте довготривалі перехоплювачі один раз; видаляйте
тимчасові, коли їхній власник звільняється. Перехоплювачі запитів повторно запускаються на кожній
повторній спробі; перехоплювачі помилок запускаються лише після вичерпання повторних спроб і
завжди повторно викидають помилку (вони не можуть підмінити її відновлювальною відповіддю).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Конфігурація повторних спроб приймає `maxRetries` (типово `0`), `retryDelay`
(типово експоненційна затримка `Math.min(1000 * 2 ** attempt, 30_000)` мс) та
`retryCondition(error, attempt)`. Коли повторні спроби увімкнено, типова умова
`retryCondition` повторює **лише безпечні HTTP-методи (`GET`, `HEAD`, `OPTIONS`)**
у разі мережевих помилок, `5xx` і `429` (ніколи не повторюючи скасовані запити, запити,
що перевищили час очікування, помилки розбору тіла 2xx-відповіді або збої перехоплювача відповідей).
Запити на зміну даних (`POST`, `PUT`, `PATCH`, `DELETE`) вимагають явного визначення `retryCondition`
на боці виклику та підтримки ідемпотентності на боці сервера, перш ніж повторне виконання буде безпечним.
Типовий `timeout` запиту становить `30_000` мс.

Клієнт забезпечує транспортний рівень, а не кеш React. Використовуйте
[хуки запитів Netron](../netron/react.md) для серверного стану Netron або
довірте кешування та інвалідацію для REST API самому застосунку-споживачу.

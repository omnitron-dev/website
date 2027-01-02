---
id: "uk/frontend/prism/http"
slug: "/uk/docs/frontend/prism/http"
title: "HTTP-клієнт"
description: "Типізовані REST-запити, скасування, перехоплювачі та явні повторні спроби."
locale: "uk"
canonicalId: "frontend/prism/http"
canonicalSha256: "6dc484fe8bca384d"
---

# HTTP-клієнт {#http-client}

`@omnitron-dev/prism/http` надає `createHttpClient` і спільний екземпляр `http`
для звичайних HTTP API. Він відокремлений від RPC-клієнта Netron.
Використовуйте його для REST-ендпоїнтів і завантажень, а для іменованих
RPC-сервісів —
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

Результатом є `HttpResponse<T>` з полями `data`, `status`, `statusText`,
`headers` (нормалізованими до ключів у нижньому регістрі) та вихідним `config`.
Узагальнений тип описує очікуване корисне навантаження, але не валідує JSON під
час виконання. Перевіряйте недовірені дані на межі застосунку.

Поле `data` у запиті завжди серіалізується через `JSON.stringify` — `FormData`,
`Blob`, `URLSearchParams` і сирі рядкові тіла не передаються без змін (для
multipart-завантажень або бінарних тіл запитів використовуйте нативний `fetch`).
Автоматична перевірка `Content-Type: application/json` зчитує заголовок
`headers['content-type']` у нижньому регістрі. Коли `responseType` має значення
`'json'`, нечитабельне або не-JSON тіло відповіді відхиляється з помилкою
`HttpError`, що містить HTTP-статус (клієнт ніколи мовчки не повертає
`data: null` і не повторює 2xx-відповідь).

## Інтерфейс запитів {#request-surface}

| Метод | Аргументи |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL та необов'язкова конфігурація запиту |
| `post`, `put`, `patch` | URL, тіло запиту та необов'язкова конфігурація запиту |
| `request` | Повний об'єкт `HttpRequestConfig` |
| `extend` | Створює інший клієнт з об'єднаною конфігурацією |
| `getConfig` | Зчитує поточну конфігурацію клієнта |

`createHttpClient` приймає `baseUrl`, `headers`, `timeout` (за замовчуванням `30_000` мс),
`retry`, `withCredentials` (за замовчуванням `false`, що відповідає `credentials: 'same-origin'`),
а також початкові `requestInterceptors`, `responseInterceptors` і `errorInterceptors`.
Позапитова конфігурація (`HttpRequestConfig`) додає `params` для параметрів запиту,
`headers`, `responseType` (`json`, `text`, `blob` або `arraybuffer`),
`rawResponse` (пропускає розбір відповіді) і `tags` (метадані сторони виклику).
Налаштовуйте політики CORS і CSRF на сервері щоразу, коли `withCredentials: true`
використовується для крос-доменних запитів. `extend()` робить знімок поточних
перехоплювачів батьківського клієнта та поверхнево об'єднує `headers` (глибоке
злиття вкладених параметрів `retry` не виконується).

## Скасування роботи під час вивільнення {#cancel-work-on-disposal}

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

`HttpError` є інтерфейсом TypeScript, а не класом часу виконання (звужуйте
перехоплені значення через `err instanceof Error && err.name === 'HttpError'`), і
надає необов'язкові поля `status`, `statusText`, `data`, `headers`, `cancelled`
та `timeout`, а також `config` запиту. `timeout` застосовується до кожної
спроби окремо (охоплює `fetch` і зчитування тіла відповіді та скидається перед
очікуванням затримки повторної спроби), тоді як `signal` залишається активним
протягом зчитування тіла відповіді й очікування між повторними спробами.
Мережевий збій може не мати HTTP-статусу. Звузьте тип перехопленого значення
перед зверненням до цих властивостей.

## Перехоплювачі та повторні спроби {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` і `addErrorInterceptor`
повертають функції видалення. Довгоживучі перехоплювачі встановлюйте один раз;
тимчасові видаляйте під час вивільнення їхнього власника. Перехоплювачі запитів
виконуються повторно на кожній спробі; перехоплювачі помилок запускаються лише
після вичерпання всіх повторних спроб і завжди повторно викидають помилку
(вони не можуть підставити резервну відповідь).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Конфігурація повторних спроб приймає `maxRetries` (за замовчуванням `0`),
`retryDelay` (за замовчуванням експоненційна затримка
`Math.min(1000 * 2 ** attempt, 30_000)` мс) та `retryCondition(error, attempt)`.
Коли повторні спроби увімкнено, стандартна функція `retryCondition` повторює
**лише безпечні HTTP-методи (`GET`, `HEAD`, `OPTIONS`)** у разі мережевих
помилок, кодів `5xx` і `429` (ніколи не повторюючи скасовані запити, запити з
вичерпаним часом очікування, помилки розбору тіла 2xx-відповіді або помилки
перехоплювачів відповіді). Операції запису (`POST`, `PUT`, `PATCH`, `DELETE`)
потребують явного `retryCondition` від сторони виклику та підтримки
іденпотентності на сервері, перш ніж повторне виконання стане безпечним.
Стандартний `timeout` запиту становить `30_000` мс.

Клієнт забезпечує транспортний рівень, а не кеш React. Для серверного стану
Netron використовуйте [хуки запитів Netron](../netron/react.md), або ж передайте
відповідальність за кешування та інвалідацію для REST API самому
застосунку-споживачу.

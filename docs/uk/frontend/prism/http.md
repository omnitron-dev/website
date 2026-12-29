---
id: "uk/frontend/prism/http"
slug: "/uk/docs/frontend/prism/http"
title: "HTTP-клієнт"
description: "Типізовані REST-запити, скасування, перехоплювачі та явні повторні спроби."
locale: "uk"
canonicalId: "frontend/prism/http"
canonicalSha256: "3623bf3da928200c"
---

# HTTP-клієнт {#http-client}

`@omnitron-dev/prism/http` надає `createHttpClient` і спільний екземпляр `http`
для звичайних HTTP API. Він відокремлений від RPC-клієнта Netron.
Використовуйте його для REST-кінцевих точок і завантажень; використовуйте
[прив'язки Prism для Netron](./index.md#netron-integration--omnitron-devprismnetron)
для іменованих RPC-сервісів.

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
`headers` (нормалізованими до ключів у нижньому регістрі) та початковим `config`.
Узагальнений параметр описує очікуване корисне навантаження; він не валідує JSON
під час виконання. Перевіряйте ненадійні дані на межі застосунку.

Дані запиту `data` завжди серіалізуються за допомогою `JSON.stringify` — `FormData`,
`Blob`, `URLSearchParams` і сирі рядкові тіла запиту не передаються без змін
(використовуйте нативний `fetch` для multipart-завантажень або двійкових тіл запитів).
Автоматична перевірка `Content-Type: application/json` зчитує заголовок `headers['content-type']`
у нижньому регістрі. Коли `responseType` має значення `'json'`, тіло відповіді не у
форматі JSON мовчки повертає `data: null`, не викидаючи виняток.

## Інтерфейс запитів {#request-surface}

| Метод | Аргументи |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL та необов'язкова конфігурація запиту |
| `post`, `put`, `patch` | URL, тіло запиту та необов'язкова конфігурація запиту |
| `request` | Повна конфігурація `HttpRequestConfig` |
| `extend` | Створює інший клієнт з об'єднаною конфігурацією |
| `getConfig` | Зчитує поточну конфігурацію клієнта |

`createHttpClient` приймає `baseUrl`, `headers`, `timeout` (за замовчуванням `30_000` мс),
`retry`, `withCredentials` (за замовчуванням `false`, що відповідає `credentials: 'same-origin'`),
а також початкові `requestInterceptors`, `responseInterceptors` та `errorInterceptors`.
Конфігурація окремого запиту (`HttpRequestConfig`) додає `params` для параметрів запиту,
`headers`, `responseType` (`json`, `text`, `blob` або `arraybuffer`),
`rawResponse` (пропустити розбір відповіді) та `tags` (метадані викликача). Налаштуйте
політики CORS і CSRF на сервері щоразу, коли `withCredentials: true` використовується для
міждоменних запитів. `extend()` створює знімок поточних перехоплювачів батьківського клієнта та
поверхово об'єднує `headers` (він не виконує глибокого злиття вкладених параметрів `retry`).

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

`HttpError` — це інтерфейс TypeScript, а не клас часу виконання (звужуйте тип перехоплених
значень за допомогою `err instanceof Error && err.name === 'HttpError'`), який надає
необов'язкові поля `status`, `statusText`, `data`, `headers`, `cancelled` і `timeout`,
а також конфігурацію запиту `config`. Мережевий збій може не мати HTTP-статусу.
Звузьте тип перехопленого значення перед читанням цих властивостей.

## Перехоплювачі та повторні спроби {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` і `addErrorInterceptor`
повертають функції для видалення. Довготривалі перехоплювачі встановлюйте один раз;
тимчасові видаляйте під час звільнення ресурсів їхнього власника. Перехоплювачі запитів
повторно запускаються під час кожної спроби; перехоплювачі помилок виконуються лише після
вичерпання всіх повторних спроб і завжди повторно викидають помилку (вони не можуть підмінити її відповіддю відновлення).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Конфігурація повторних спроб приймає `maxRetries` (за замовчуванням `0`), `retryDelay`
(за замовчуванням експоненційна затримка `Math.min(1000 * 2 ** attempt, 30_000)` мс) та
`retryCondition(error, attempt)` (за замовчуванням повторює мережеві помилки, `5xx` і
`429`, але ніколи не повторює скасовані запити або запити, що перевищили час очікування).
Стандартний `timeout` запиту становить `30_000` мс. Явно задавайте політику повторних
спроб для конкретної операції: повторне відтворення запиту на оплату або створення може
дублювати побічний ефект. Перш ніж безпечно повторювати такий запит, потрібні ключ
ідемпотентності та підтримка з боку сервера.

Клієнт забезпечує транспортні механізми, а не кеш React. Використовуйте
[хуки запитів Netron](../netron/react.md) для серверного стану Netron або дозвольте
споживчому застосунку самостійно керувати кешуванням та інвалідацією для REST API.

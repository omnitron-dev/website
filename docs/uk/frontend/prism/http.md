---
id: "uk/frontend/prism/http"
slug: "/uk/docs/frontend/prism/http"
title: "HTTP-клієнт"
description: "Типізовані REST-запити, скасування, перехоплювачі та явні повторні спроби."
locale: "uk"
canonicalId: "frontend/prism/http"
canonicalSha256: "249a24d7607e2dd4"
---

# HTTP-клієнт {#http-client}

`@omnitron-dev/prism/http` надає `createHttpClient` і спільний екземпляр `http`
для звичайних HTTP API. Він окремий від RPC-клієнта Netron.
Використовуйте його для REST-ендпоінтів і завантажень; для іменованих
RPC-сервісів використовуйте [прив'язки Netron у Prism](./index.md#netron-integration--omnitron-devprismnetron).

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
`headers` та вихідним `config`. Узагальнений тип описує очікуване корисне
навантаження; він не валідує JSON під час виконання. Валідуйте недовірені
дані на межі застосунку.

## Інтерфейс запитів {#request-surface}

| Метод | Аргументи |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL та необов'язкова конфігурація запиту |
| `post`, `put`, `patch` | URL, тіло запиту та необов'язкова конфігурація запиту |
| `request` | Повний об'єкт `HttpRequestConfig` |
| `extend` | Створює ще один клієнт з об'єднаною конфігурацією |
| `getConfig` | Зчитує поточну конфігурацію клієнта |

Використовуйте `params` для параметрів запиту (query), `headers` для заголовків
окремого запиту та `responseType` для `json`, `text`, `blob` або `arraybuffer`.
`withCredentials` керує передачею облікових даних cookie; також налаштуйте
політику CORS і CSRF на сервері, коли облікові дані передаються між різними джерелами (origin).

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

`HttpError` надає необов'язкові поля `status`, `data`, `headers`, `cancelled` та
`timeout`, а також `config` запиту. Мережевий збій може не мати статусу HTTP.
Звузьте тип перехопленого значення, перш ніж читати ці властивості.

## Перехоплювачі та повторні спроби {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` і `addErrorInterceptor`
повертають функції видалення. Довгоживучі перехоплювачі встановлюйте один раз;
тимчасові видаляйте під час звільнення їхнього власника.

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
`retryCondition(error, attempt)` (типово повторює мережеві помилки, `5xx` і
`429`, але ніколи не повторює скасовані запити чи запити з вичерпаним часом очікування).
Типовий `timeout` запиту становить `30_000` мс. Явно задавайте політику повторних
спроб для операції: повторне відправлення запиту на оплату або створення може
продублювати побічний ефект. Перш ніж безпечно повторювати такий запит, потрібні
ключ ідемпотентності та підтримка з боку сервера.

Клієнт забезпечує лише транспортну механіку, а не кеш React. Використовуйте
[хуки запитів Netron](../netron/react.md) для серверного стану Netron або
керуйте кешуванням та інвалідацією для REST API у застосунку-споживачі.

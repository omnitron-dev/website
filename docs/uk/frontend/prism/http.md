---
id: "uk/frontend/prism/http"
slug: "/uk/docs/frontend/prism/http"
title: "HTTP-клієнт"
description: "Типізовані REST-запити, скасування, перехоплювачі та явні повторні спроби."
locale: "uk"
canonicalId: "frontend/prism/http"
canonicalSha256: "428a0fce9842bb7c"
---

# HTTP-клієнт {#http-client}

`@omnitron-dev/prism/http` надає `createHttpClient` і спільний екземпляр `http` для звичайних HTTP API. Він відокремлений від RPC-клієнта Netron. Використовуйте його для REST-ендпоінтів і завантажень; для іменованих RPC-сервісів використовуйте [прив'язки Prism до Netron](./index.md#netron-integration--omnitron-devprismnetron).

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

Результатом є `HttpResponse<T>` із полями `data`, `status`, `statusText`, `headers` та вихідним `config`. Узагальнений тип описує очікуване корисне навантаження; він не валідує JSON під час виконання. Валідуйте недовірені дані на межі застосунку.

## Інтерфейс запитів {#request-surface}

| Метод | Аргументи |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL і необов'язкова конфігурація запиту |
| `post`, `put`, `patch` | URL, тіло запиту та необов'язкова конфігурація запиту |
| `request` | Повна конфігурація `HttpRequestConfig` |
| `extend` | Створює інший клієнт з об'єднаною конфігурацією |
| `getConfig` | Зчитує поточну конфігурацію клієнта |

Використовуйте `params` для параметрів запиту (query parameters), `headers` для заголовків окремого запиту та `responseType` для `json`, `text`, `blob` або `arraybuffer`. `withCredentials` керує передаванням облікових даних cookie; також налаштуйте політику CORS і CSRF на сервері, якщо облікові дані передаються між різними джерелами (cross-origin).

## Скасування роботи під час вивільнення ресурсів {#cancel-work-on-disposal}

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

`HttpError` надає необов'язкові поля `status`, `data`, `headers`, `cancelled` і `timeout`, а також `config` запиту. Мережевий збій може не мати статусу HTTP. Звузьте тип перехопленого значення перед читанням цих властивостей.

## Перехоплювачі та повторні спроби {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` та `addErrorInterceptor` повертають функції видалення. Встановлюйте довгоживучі перехоплювачі один раз; видаляйте тимчасові, коли їхній власник вивільняється.

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Конфігурація повторних спроб приймає `maxRetries`, `retryDelay` та `retryCondition(error, attempt)`. Налаштовуйте політику повторних спроб явно для кожної операції: повторне виконання запиту на оплату або створення може дублювати побічний ефект. Щоб безпечно повторювати такий запит, потрібні ключ ідемпотентності та підтримка з боку сервера.

Клієнт забезпечує лише транспортний рівень, а не кеш React. Використовуйте [хуки запитів Netron](../netron/react.md) для серверного стану Netron або передайте керування кешуванням та інвалідацією для REST API самому застосунку-споживачу.

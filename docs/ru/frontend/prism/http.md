---
id: "ru/frontend/prism/http"
slug: "/ru/docs/frontend/prism/http"
title: "HTTP-клиент"
description: "Типизированные REST-запросы, отмена, перехватчики и явные повторные попытки."
locale: "ru"
canonicalId: "frontend/prism/http"
canonicalSha256: "3623bf3da928200c"
---

# HTTP-клиент {#http-client}

`@omnitron-dev/prism/http` предоставляет `createHttpClient` и общий экземпляр `http`
для обычных HTTP API. Он отделён от RPC-клиента Netron.
Используйте его для REST-эндпоинтов и загрузок; используйте
[привязки Netron в Prism](./index.md#netron-integration--omnitron-devprismnetron)
для именованных RPC-сервисов.

## Выполнение запроса {#make-a-request}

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

Результат имеет тип `HttpResponse<T>` со свойствами `data`, `status`, `statusText`,
`headers` (ключи приведены к нижнему регистру) и исходным объектом `config`. Обобщённый параметр типа
описывает ожидаемую полезную нагрузку, но не валидирует JSON во время выполнения. Проверяйте
недоверенные данные на границе приложения.

Поле `data` запроса всегда сериализуется через `JSON.stringify` — объекты `FormData`, `Blob`,
`URLSearchParams` и необработанные строковые тела не передаются напрямую без изменений (используйте
нативный `fetch` для multipart-загрузок или бинарных тел запросов). Автоматическая проверка
`Content-Type: application/json` проверяет ключ в нижнем регистре `headers['content-type']`.
Когда `responseType` равен `'json'`, тело ответа, не являющееся JSON, без выброса исключения
возвращает результат с `data: null`.

## Интерфейс запросов {#request-surface}

| Метод | Аргументы |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL и необязательная конфигурация запроса |
| `post`, `put`, `patch` | URL, тело и необязательная конфигурация запроса |
| `request` | Полный объект `HttpRequestConfig` |
| `extend` | Создаёт ещё один клиент с объединённой конфигурацией |
| `getConfig` | Читает текущую конфигурацию клиента |

`createHttpClient` принимает `baseUrl`, `headers`, `timeout` (по умолчанию `30_000` мс),
`retry`, `withCredentials` (по умолчанию `false`, что соответствует `credentials: 'same-origin'`),
а также начальные `requestInterceptors`, `responseInterceptors` и `errorInterceptors`.
Конфигурация отдельного запроса (`HttpRequestConfig`) добавляет `params` для query-параметров,
`headers`, `responseType` (`json`, `text`, `blob` или `arraybuffer`),
`rawResponse` (пропуск разбора ответа) и `tags` (метаданные вызывающей стороны). Настраивайте
политики CORS и CSRF на сервере всякий раз, когда `withCredentials: true` используется для междоменных
запросов. Метод `extend()` делает снимок текущих перехватчиков родительского клиента и выполняет поверхностное слияние
`headers` (глубокое слияние вложенных параметров `retry` не выполняется).

## Отмена работы при освобождении {#cancel-work-on-disposal}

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

`HttpError` представляет собой интерфейс TypeScript, а не класс времени выполнения (сужайте перехваченные
значения с помощью `err instanceof Error && err.name === 'HttpError'`), и предоставляет
необязательные поля `status`, `statusText`, `data`, `headers`, `cancelled` и `timeout`,
а также объект `config` запроса. Сетевой сбой может не иметь HTTP-статуса.
Сузьте тип перехваченного значения перед чтением этих свойств.

## Перехватчики и повторные попытки {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` и `addErrorInterceptor`
возвращают функции удаления. Устанавливайте долгоживущие перехватчики один раз; удаляйте
временные при освобождении их владельца. Перехватчики запросов выполняются повторно при каждой
попытке повтора; перехватчики ошибок запускаются только после исчерпания повторных попыток и
всегда повторно выбрасывают ошибку (они не могут подменить ответ для восстановления).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Конфигурация повторных попыток принимает `maxRetries` (по умолчанию `0`), `retryDelay`
(по умолчанию экспоненциальная задержка `Math.min(1000 * 2 ** attempt, 30_000)` мс) и
`retryCondition(error, attempt)` (по умолчанию повторяются сетевые ошибки, `5xx` и
`429`, при этом отменённые или завершившиеся по тайм-ауту запросы никогда не повторяются). Тайм-аут
запроса по умолчанию составляет `30_000` мс. Задавайте политику повторных попыток явно для конкретной
операции: повторный вызов запроса оплаты или создания ресурса может дублировать побочный
эффект. Чтобы повтор такой операции был безопасен, необходимы ключ идемпотентности и поддержка со стороны сервера.

Клиент обеспечивает транспортный механизм, а не кэш React. Используйте
[хуки запросов Netron](../netron/react.md) для работы с серверным состоянием Netron либо позвольте
потребляющему приложению самостоятельно управлять кэшированием и инвалидацией для REST API.

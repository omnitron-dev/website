---
id: "ru/frontend/prism/http"
slug: "/ru/docs/frontend/prism/http"
title: "HTTP-клиент"
description: "Типизированные REST-запросы, отмена, перехватчики и явные повторные попытки."
locale: "ru"
canonicalId: "frontend/prism/http"
canonicalSha256: "249a24d7607e2dd4"
---

# HTTP-клиент {#http-client}

`@omnitron-dev/prism/http` предоставляет `createHttpClient` и общий экземпляр
`http` для работы с обычными HTTP API. Он отделён от RPC-клиента Netron.
Используйте его для REST-эндпоинтов и загрузок; для именованных
RPC-сервисов используйте
[привязки Netron в Prism](./index.md#netron-integration--omnitron-devprismnetron).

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

Результатом является `HttpResponse<T>` со свойствами `data`, `status`,
`statusText`, `headers` и исходным `config`. Параметр типа описывает
ожидаемую полезную нагрузку; он не валидирует JSON во время выполнения.
Проверяйте недоверенные данные на границе приложения.

## Поверхность запросов {#request-surface}

| Метод | Аргументы |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL и необязательная конфигурация запроса |
| `post`, `put`, `patch` | URL, тело запроса и необязательная конфигурация запроса |
| `request` | Полный объект `HttpRequestConfig` |
| `extend` | Создаёт другой клиент с объединённой конфигурацией |
| `getConfig` | Считывает текущую конфигурацию клиента |

Используйте `params` для параметров строки запроса, `headers` для заголовков
конкретного запроса и `responseType` для `json`, `text`, `blob` или
`arraybuffer`. Свойство `withCredentials` управляет передачей cookie-учётных
данных; при междоменных запросах с учётными данными также настройте политики
CORS и CSRF на сервере.

## Отмена работы при освобождении ресурсов {#cancel-work-on-disposal}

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

`HttpError` предоставляет необязательные поля `status`, `data`, `headers`,
`cancelled` и `timeout`, а также `config` запроса. При сетевом сбое статус
HTTP может отсутствовать. Сузьте тип перехваченного значения перед чтением
этих свойств.

## Перехватчики и повторные попытки {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` и `addErrorInterceptor`
возвращают функции удаления. Устанавливайте долгоживущие перехватчики один
раз; удаляйте временные при освобождении их владельца.

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Конфигурация повторных попыток принимает `maxRetries` (по умолчанию `0`),
`retryDelay` (по умолчанию экспоненциальная задержка
`Math.min(1000 * 2 ** attempt, 30_000)` мс) и `retryCondition(error, attempt)`
(по умолчанию повторяет сетевые ошибки, `5xx` и `429`, но никогда не повторяет
отменённые запросы или запросы с истёкшим временем ожидания). Таймаут запроса
по умолчанию — `30_000` мс. Задавайте политику повторных попыток явно под
конкретную операцию: повторная отправка запроса на оплату или создание может
продублировать побочный эффект. Чтобы такой запрос было безопасно повторять,
необходимы ключ идемпотентности и поддержка на стороне сервера.

Клиент отвечает только за транспортный уровень, а не за кеш React. Для
состояния сервера Netron используйте
[хуки запросов Netron](../netron/react.md) либо управляйте кешированием и
инвалидацией REST API на стороне потребляющего приложения.

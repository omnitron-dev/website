---
id: "ru/frontend/prism/http"
slug: "/ru/docs/frontend/prism/http"
title: "HTTP-клиент"
description: "Типизированные REST-запросы, отмена, перехватчики и явные повторные попытки."
locale: "ru"
canonicalId: "frontend/prism/http"
canonicalSha256: "6dc484fe8bca384d"
---

# HTTP-клиент {#http-client}

Пакет `@omnitron-dev/prism/http` предоставляет `createHttpClient` и общий
экземпляр `http` для обычных HTTP API. Он отделён от RPC-клиента Netron.
Используйте его для конечных точек REST и загрузок; для именованных
RPC-сервисов используйте
[привязки Prism к Netron](./index.md#netron-integration--omnitron-devprismnetron).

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

Результатом является `HttpResponse<T>` со свойствами `data`, `status`, `statusText`,
`headers` (ключи приведены к нижнему регистру) и исходным объектом `config`. Обобщённый
тип описывает ожидаемую полезную нагрузку, но не выполняет валидацию JSON во время
выполнения. Проверяйте ненадёжные полезные нагрузки на границе приложения.

Поле `data` запроса всегда сериализуется с помощью `JSON.stringify` — объекты
`FormData`, `Blob`, `URLSearchParams` и необработанные строковые тела запросов не
передаются напрямую в исходном виде (для multipart-загрузок или бинарных тел
запросов используйте нативный `fetch`). Автоматическая проверка
`Content-Type: application/json` проверяет заголовок `headers['content-type']` в
нижнем регистре. Если `responseType` равен `'json'`, нечитаемое или не-JSON тело
ответа отклоняет промис с ошибкой `HttpError`, содержащей HTTP-статус (клиент
никогда не возвращает молча `data: null` и никогда не повторяет 2xx-ответ).

## Интерфейс запросов {#request-surface}

| Метод | Аргументы |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL и необязательная конфигурация запроса |
| `post`, `put`, `patch` | URL, тело запроса и необязательная конфигурация запроса |
| `request` | Полный объект `HttpRequestConfig` |
| `extend` | Создаёт ещё один клиент с объединённой конфигурацией |
| `getConfig` | Читает текущую конфигурацию клиента |

`createHttpClient` принимает параметры `baseUrl`, `headers`, `timeout` (по умолчанию
`30_000` мс), `retry`, `withCredentials` (по умолчанию `false`, что соответствует
`credentials: 'same-origin'`), а также начальные `requestInterceptors`,
`responseInterceptors` и `errorInterceptors`. Конфигурация конкретного запроса
(`HttpRequestConfig`) добавляет `params` для параметров строки запроса, `headers`,
`responseType` (`json`, `text`, `blob` или `arraybuffer`), `rawResponse` (пропуск
разбора ответа) и `tags` (метаданные вызывающей стороны). Настраивайте политики
CORS и CSRF на сервере всякий раз, когда `withCredentials: true` используется для
кросс-доменных запросов. Метод `extend()` делает снимок текущих перехватчиков
родительского клиента и выполняет поверхностное слияние `headers` (вложенные
параметры `retry` глубоко не объединяются).

## Отмена операций при освобождении ресурсов {#cancel-work-on-disposal}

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

`HttpError` — это интерфейс TypeScript, а не класс времени выполнения (сужайте
перехваченные значения проверкой `err instanceof Error && err.name === 'HttpError'`),
который предоставляет необязательные поля `status`, `statusText`, `data`, `headers`,
`cancelled` и `timeout`, а также `config` запроса. Параметр `timeout` применяется к
каждой попытке отдельно (охватывает вызов `fetch` и чтение тела ответа, после чего
сбрасывается перед паузой ожидания перед повтором), тогда как `signal` остаётся
активным как во время чтения тела ответа, так и во время пауз перед повторными
попытками. Сетевой сбой может не иметь HTTP-статуса.
Сужайте тип перехваченного значения перед чтением этих свойств.

## Перехватчики и повторные попытки {#interceptors-and-retries}

Методы `addRequestInterceptor`, `addResponseInterceptor` и `addErrorInterceptor`
возвращают функции для удаления перехватчика. Долгоживущие перехватчики
устанавливайте один раз; временные удаляйте при освобождении их владельца.
Перехватчики запросов выполняются повторно при каждой попытке; перехватчики ошибок
запускаются только после исчерпания всех повторных попыток и всегда повторно
выбрасывают ошибку (они не могут подставить резервный ответ).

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
`Math.min(1000 * 2 ** attempt, 30_000)` мс) и `retryCondition(error, attempt)`.
Когда повторные попытки включены, функция `retryCondition` по умолчанию повторяет
**только безопасные HTTP-методы (`GET`, `HEAD`, `OPTIONS`)** при сетевых ошибках,
статусах `5xx` и `429` (никогда не повторяя отменённые или истёкшие по тайм-ауту
запросы, ошибки разбора тела 2xx-ответа или сбои в перехватчиках ответов).
Операции записи (`POST`, `PUT`, `PATCH`, `DELETE`) требуют явной функции
`retryCondition` от вызывающей стороны и поддержки идемпотентности на сервере,
прежде чем повторное выполнение станет безопасным. Тайм-аут запроса по умолчанию
составляет `30_000` мс.

Клиент предоставляет транспортную механику, а не кэш React. Используйте
[хуки запросов Netron](../netron/react.md) для серверного состояния Netron либо
управляйте кэшированием и инвалидацией для REST API на стороне потребляющего
приложения.

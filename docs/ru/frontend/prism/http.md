---
id: "ru/frontend/prism/http"
slug: "/ru/docs/frontend/prism/http"
title: "HTTP-клиент"
description: "Типизированные REST-запросы, отмена, перехватчики и явные повторные попытки."
locale: "ru"
canonicalId: "frontend/prism/http"
canonicalSha256: "3a435ec791ebd255"
---

# HTTP-клиент {#http-client}

`@omnitron-dev/prism/http` предоставляет функцию `createHttpClient` и общий
экземпляр `http` для обычных HTTP API. Он отделён от RPC-клиента Netron.
Используйте его для REST-конечных точек и загрузок, а для именованных
RPC-сервисов применяйте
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

Результатом является `HttpResponse<T>` с полями `data`, `status`, `statusText`,
`headers` (нормализованными к ключам в нижнем регистре) и исходным `config`.
Параметр типа описывает ожидаемую полезную нагрузку; он не проверяет JSON во
время выполнения. Проверяйте недоверенные данные на границе приложения.

Тело запроса `data` всегда сериализуется с помощью `JSON.stringify` — объекты
`FormData`, `Blob`, `URLSearchParams` и необработанные строковые тела не
передаются в неизменном виде (используйте нативный `fetch` для multipart-загрузок
или бинарных тел запросов). Автоматическая проверка `Content-Type: application/json`
сверяет заголовок `headers['content-type']` в нижнем регистре.
Если `responseType` равен `'json'`, нечитаемое или не являющееся JSON тело
ответа отклоняется с ошибкой `HttpError`, содержащей HTTP-статус (никогда
не возвращая молча `data: null` и никогда не повторяя ответ 2xx).

## Интерфейс запросов {#request-surface}

| Метод | Аргументы |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL и необязательная конфигурация запроса |
| `post`, `put`, `patch` | URL, тело и необязательная конфигурация запроса |
| `request` | Полная конфигурация `HttpRequestConfig` |
| `extend` | Создаёт другой клиент с объединённой конфигурацией |
| `getConfig` | Считывает текущую конфигурацию клиента |

`createHttpClient` принимает `baseUrl`, `headers`, `timeout` (по умолчанию
`30_000` мс), `retry`, `withCredentials` (по умолчанию `false`, что
соответствует `credentials: 'same-origin'`), а также начальные
`requestInterceptors`, `responseInterceptors` и `errorInterceptors`.
Конфигурация отдельного запроса (`HttpRequestConfig`) добавляет `params` для
параметров строки запроса, `headers`, `responseType` (`json`, `text`, `blob`
или `arraybuffer`), `rawResponse` (пропустить разбор ответа) и `tags`
(метаданные вызывающей стороны). Настраивайте серверные политики CORS и CSRF
всякий раз, когда `withCredentials: true` используется для кросс-доменного
запроса. `extend()` делает снимок текущих перехватчиков родительского клиента и
поверхностно объединяет `headers` (глубокое слияние вложенных параметров `retry`
не выполняется).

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

`HttpError` — это интерфейс TypeScript, а не класс времени выполнения
(сужайте тип перехваченных значений через `err instanceof Error && err.name === 'HttpError'`),
предоставляющий необязательные поля `status`, `statusText`, `data`, `headers`,
`cancelled` и `timeout`, а также `config` запроса. И `signal`, и `timeout`
остаются активными во время чтения тела ответа и в периоды ожидания перед
повторной попыткой. Сетевой сбой может не иметь HTTP-статуса.
Сузьте тип перехваченного значения перед чтением этих свойств.

## Перехватчики и повторные попытки {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` и `addErrorInterceptor`
возвращают функции удаления. Устанавливайте долгоживущие перехватчики один
раз; удаляйте временные при освобождении их владельца. Перехватчики запросов
выполняются заново при каждой повторной попытке; перехватчики ошибок
запускаются только после исчерпания всех попыток и всегда повторно
выбрасывают ошибку (они не могут подменить ответ для восстановления).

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
Когда повторные попытки включены, функция `retryCondition` по умолчанию
повторяет **только безопасные HTTP-методы (`GET`, `HEAD`, `OPTIONS`)** при
сетевых ошибках, статусах `5xx` и `429` (никогда не повторяя отменённые или
превысившие время ожидания запросы, ошибки разбора тела ответа 2xx или ошибки
перехватчиков ответов). Записывающие методы (`POST`, `PUT`, `PATCH`, `DELETE`)
требуют явного указания `retryCondition` вызывающей стороной и поддержки
идемпотентности на сервере, прежде чем повторное выполнение станет безопасным.
Значение `timeout` запроса по умолчанию составляет `30_000` мс.

Клиент предоставляет транспортную механику, а не кэш React. Используйте
[хуки запросов Netron](../netron/react.md) для серверного состояния Netron
или управляйте кэшированием и инвалидацией для REST API на стороне
потребляющего приложения.

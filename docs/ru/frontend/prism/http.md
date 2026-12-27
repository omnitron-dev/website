---
id: "ru/frontend/prism/http"
slug: "/ru/docs/frontend/prism/http"
title: "HTTP-клиент"
description: "Типизированные REST-запросы, отмена, перехватчики и явные повторные попытки."
locale: "ru"
canonicalId: "frontend/prism/http"
canonicalSha256: "428a0fce9842bb7c"
---

# HTTP-клиент {#http-client}

`@omnitron-dev/prism/http` предоставляет `createHttpClient` и общий
экземпляр `http` для обычных HTTP API. Он отделён от RPC-клиента Netron.
Используйте его для REST-эндпоинтов и загрузок; для именованных
RPC-сервисов используйте
[привязки Netron из Prism](./index.md#netron-integration--omnitron-devprismnetron).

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
`statusText`, `headers` и исходным объектом `config`. Обобщённый тип (generic)
описывает ожидаемую полезную нагрузку, но не проверяет JSON во время
выполнения. Проверяйте ненадёжные данные на границе приложения.

## Интерфейс запросов {#request-surface}

| Метод | Аргументы |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL и необязательная конфигурация запроса |
| `post`, `put`, `patch` | URL, тело запроса и необязательная конфигурация запроса |
| `request` | Полный объект `HttpRequestConfig` |
| `extend` | Создаёт ещё один клиент с объединённой конфигурацией |
| `getConfig` | Считывает текущую конфигурацию клиента |

Используйте `params` для параметров строки запроса, `headers` для
заголовков отдельного запроса и `responseType` для значений `json`,
`text`, `blob` или `arraybuffer`. Флаг `withCredentials` управляет
передачей учётных данных cookie; при кросс-доменных запросах с учётными
данными также настройте политики CORS и CSRF на сервере.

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

`HttpError` предоставляет необязательные поля `status`, `data`, `headers`,
`cancelled` и `timeout`, а также конфигурацию запроса `config`. При
сетевом сбое HTTP-статус может отсутствовать. Сузьте тип перехваченного
значения перед чтением этих свойств.

## Перехватчики и повторные попытки {#interceptors-and-retries}

Методы `addRequestInterceptor`, `addResponseInterceptor` и
`addErrorInterceptor` возвращают функции удаления. Долгоживущие
перехватчики устанавливайте один раз; временные удаляйте при освобождении
их владельца.

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Конфигурация повторных попыток принимает `maxRetries`, `retryDelay` и
`retryCondition(error, attempt)`. Задавайте политику повторных попыток
явно для каждой операции: повторный запуск запроса на оплату или создание
может привести к дублированию побочного эффекта. Чтобы такой запрос было
безопасно повторять, требуются ключ идемпотентности и его поддержка на
стороне сервера.

Клиент обеспечивает транспортную механику, а не React-кэш. Используйте
[хуки запросов Netron](../netron/react.md) для серверного состояния Netron
либо организуйте кэширование и инвалидацию для REST API на уровне самого
потребляющего приложения.

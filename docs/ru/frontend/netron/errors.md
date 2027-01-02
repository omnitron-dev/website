---
sidebar_position: 9
id: "ru/frontend/netron/errors"
slug: "/ru/docs/frontend/netron/errors"
title: "Обработка ошибок"
description: "Типизированные ошибки при передаче по сети, классификация повторных попыток и паттерны восстановления."
locale: "ru"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7906363a7db07ca6"
---

# Обработка ошибок {#error-handling}

Формы удалённых ошибок различаются между браузерным `HttpClient` по умолчанию и бинарными/пиринговыми транспортами:

- **Стандартный `HttpClient`** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })`, HTTP `MultiBackendClient`) выбрасывает обычный `Error`, соответствующий интерфейсу `HttpRefusalError` (`{ status?, code?, details?, retryAfterMs? }`, экспортируется **только как тип**, а не как класс времени выполнения) при отклонении запроса сервером, со строковым полем `code` (строкой HTTP-статуса, например `'404'`, или бизнес-кодом `details.errorCode`). Таймауты и сбои `fetch` выбрасывают обычный `Error` с `code: 'TIMEOUT'` или `code: 'NETWORK_ERROR'`.
- **Бинарный `WebSocketClient`** и более низкоуровневые **`HttpRemotePeer` / `HttpConnection`** воссоздают экземпляры `TitanError` (содержащие числовой `ErrorCode`) и выбрасывают `NetworkError` / `TimeoutError`.

Выполняйте ветвление по HTTP-статусу (`errorStatus(e)` из `@omnitron-dev/netron-browser/middleware`) или проверяйте `code`, вместо того чтобы полагаться на `instanceof TitanError` при работе с HTTP-клиентами.

## TitanError и `errorStatus` {#titanerror}

`TitanError` и `ErrorCode` импортируются из подпути `/errors`, а не из корня пакета. Корень экспортирует ошибки транспортного уровня (`NetronError`, `ConnectionError`, `TimeoutError`, …), используемые в `WebSocketClient` и `HttpRemotePeer`, тогда как `/errors` содержит `TitanError`, `ErrorCode`, фабрику `Errors` и `toTitanError`.

Функция `errorStatus(e)` работает одинаково как для `HttpClient` (`HttpRefusalError`), так и для `WebSocketClient` / `HttpRemotePeer` (`TitanError`):

```typescript
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';
import type { HttpRefusalError } from '@omnitron-dev/netron-browser/client';

try {
  await users.findById('missing');
} catch (e) {
  const details = (e as HttpRefusalError)?.details as { errors?: unknown[] } | undefined;

  switch (errorStatus(e)) {
    case ErrorCode.NOT_FOUND:           return null;
    case ErrorCode.UNAUTHORIZED:        return reauth();
    case ErrorCode.FORBIDDEN:           return showAccessDenied();
    case ErrorCode.TOO_MANY_REQUESTS:   return scheduleRetry(e);
    case ErrorCode.VALIDATION_ERROR:    return showFieldErrors(details?.errors);
    case ErrorCode.SERVICE_UNAVAILABLE: return showOutage();
    case ErrorCode.REQUEST_TIMEOUT:     return showTimeout();
    default:                            throw e;
  }
}
```

Полное перечисление `ErrorCode` соответствует кодам состояния HTTP — полный справочник смотрите в разделе [Titan / Каталог ошибок](../../titan/modules/errors-catalog.mdx).

## Контракт HTTP-ошибок {#http-error-contract}

HTTP-клиенты для Node и браузера используют общий декодер из `netron-protocol` (`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). Пути обработки пира, соединения и подсказок для отдельного запроса сохраняют числовые коды, десятичные строковые коды и общие символьные коды, такие как `FORBIDDEN`. Символы уровня приложения остаются в `details.errorCode`; их числовая категория определяется по HTTP-статусу. `TitanError.responseStatus` фиксирует фактический транспортный статус HTTP отдельно от сопоставленного `httpStatus` (он исключается из сетевых конвертов RPC, чтобы код ограничения частоты запросов внутри полезной нагрузки HTTP 503 не мог выдать себя за отказ 429 до начала выполнения). Для ответов HTTP `429` и `503` функция `decodeHttpError` разбирает заголовок `Retry-After` с помощью `parseRetryAfterMs` и объединяет более длинное окно в `details.retryAfter`; `retryDelayFloorMs(error)` вычисляет объединённую нижнюю границу в миллисекундах (возвращая `Infinity` при некорректных или отрицательных значениях, чтобы вызывающий код повторов никогда не планировал немедленный таймер), а `TitanError.getRetryStrategy()` отклоняет задержки свыше `2_147_483_647` мс. `HttpClient` также экспортирует TypeScript-интерфейс `HttpRefusalError` (из `@omnitron-dev/netron-browser` и `/client`), представляющий обычные отклонения `Error`, включая некоррелированные отказы шлюза HTTP `429`/`503` (`{ success: false, error }` без `id`/`data`/`result`) с необязательным полем `retryAfterMs`, строго отклоняя смешанные конверты RPC с ошибкой `InvalidResponseError`.
Некорректные коды откатываются к категории сбоя — никогда к `NaN` или статусу успеха.
Заголовки `X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` и `X-Span-Id` остаются доступными в объекте ошибки для диагностики, включая сбои аутентификации и ограничения частоты запросов.

Отказ в доступе остаётся статусом 403; недоступность центра полномочий остаётся статусом 503. Это различие определяет как сообщение, показываемое оператору, так и решение, которое может принять агент.
Не повторяйте отклонённую мутацию и не интерпретируйте таймаут как доказательство отмены операции.
Дедлайн запроса включает чтение тела ответа, а не только получение его заголовков;
истечение срока одного запроса не отменяет другой запрос на том же соединении.

## Ошибки транспортного уровня {#transport-level-errors}

Ошибки, которые не приходят из серверной системы `TitanError`:

| Класс | Когда возникает | Восстановима ли? |
| ----- | --------------- | :--------------: |
| `NetworkError` | Сбой DNS, отказ в соединении, браузер в офлайне | ✓ (часто) |
| `TimeoutError` | Запрос превысил `timeout` | ⚠ (иногда) |
| `ConnectionError` | Ошибка обновления до WS; недействительный HTTP-сертификат | ✗ |
| `TransportError` | Общий сбой транспортного уровня | ⚠ |

Они экспортируются из корня пакета вместе с другими классами ошибок Netron (`NetronError`, `ProtocolError`, `ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`, `SerializationError`).

> Класса `CircuitOpenError` **не существует**. Когда автоматический выключатель текучего HTTP-интерфейса разомкнут, он выбрасывает `TitanError` с `code: ErrorCode.SERVICE_UNAVAILABLE` (сообщение `"Circuit breaker is open"`) — проверяйте код, а не класс.

```typescript
import { NetworkError, TimeoutError } from '@omnitron-dev/netron-browser';
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

try {
  await users.findById(id);
} catch (e) {
  const code = (e as { code?: unknown })?.code;
  if (e instanceof NetworkError || code === 'NETWORK_ERROR') {
    return showOfflineBanner();
  }
  if (e instanceof TimeoutError || code === 'TIMEOUT') {
    return showSlowNetworkWarning();
  }
  // Circuit breaker open (fluent HTTP interface) or 503 outage:
  if (errorStatus(e) === ErrorCode.SERVICE_UNAVAILABLE) {
    return showServiceUnavailable();
  }
  throw e;
}
```

## Ошибки в `useQuery` / `useMutation` {#errors-in-usequery--usemutation}

Ошибки попадают в свойство `error`:

```tsx
const { data, error, isError } = users.getUser.useQuery([id]);

if (isError) {
  if (errorStatus(error) === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

Для мутаций:

```tsx
const invite = users.invite.useMutation({
  onError: (error) => {
    const fieldErrors = (error as HttpRefusalError)?.details?.errors as
      | Array<{ path: string; message: string }>
      | undefined;
    if (errorStatus(error) === ErrorCode.VALIDATION_ERROR && fieldErrors) {
      for (const fieldErr of fieldErrors) {
        form.setError(fieldErr.path, { type: 'server', message: fieldErr.message });
      }
    } else {
      toast.error('Could not send invite');
    }
  },
});
```

## Серверные ошибки валидации {#server-side-validation-errors}

Когда сервис, обёрнутый в `ValidationMiddleware`, отклоняет запрос с ошибкой `ValidationError` (`422`), объект ошибки содержит детали по полям в `details.errors` (обратите внимание, что встроенная валидация входных данных `@Contract` в Netron без `ValidationMiddleware` возвращает `400 INVALID_ARGUMENT` с минимальным сообщением — см. [Titan / Валидация](../../titan/validation/overview.md)):

```typescript
{
  code: ErrorCode.VALIDATION_ERROR,
  message: 'Validation failed',
  details: {
    errors: [
      { path: 'email',    message: 'Invalid email format',  expected: 'email', received: 'foo' },
      { path: 'password', message: 'Must be ≥ 8 characters' },
    ],
  },
}
```

Сопоставьте их с полями формы:

```tsx
catch (e) {
  const fieldErrors = (e as HttpRefusalError)?.details?.errors as
    | Array<{ path: string; message: string }>
    | undefined;
  if (errorStatus(e) === ErrorCode.VALIDATION_ERROR && fieldErrors) {
    for (const err of fieldErrors) {
      form.setError(err.path as any, { type: 'server', message: err.message });
    }
    return;
  }
  form.setError('root', { message: 'Something went wrong' });
}
```

Ошибка появится под соответствующим компонентом `<Field>` точно так же, как и клиентские ошибки — никакой особой логики UI не требуется.

## Классификация повторных попыток {#retry-classification}

Механизм повторных попыток текучего HTTP-интерфейса (`RetryOptions`, через `.retry({ ... })`) поставляется со стандартной функцией `shouldRetry`, которая классифицирует сбои по тому, гарантированно ли запрос не дошёл до сервера или произошёл *неоднозначный* сбой, при котором запрос мог быть обработан. Неоднозначные сбои повторяются **только если вы пометили вызов флагом `idempotent: true`**, чтобы мутация никогда не выполнялась повторно незаметно для вас:

| Сбой | Повторяется по умолчанию? | Почему |
| ---- | :-----------------------: | ------ |
| Отказ в соединении / DNS / недостижимость | ✓ | Запрос гарантированно не дошёл до сервера |
| `429 TOO_MANY_REQUESTS` | только при `idempotent` | Обработчик или хук после вызова может вернуть `429` уже после фиксации записи; учитывает `Retry-After` (`retryDelayFloorMs`) |
| Сброс соединения / таймаут | только при `idempotent` | Неоднозначно — запрос мог быть обработан |
| `5xx` (серверные) / `408` | только при `idempotent` | Неоднозначно |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | только при `idempotent` | Неоднозначно |
| Прочие `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Детерминированная ошибка клиента — результат не изменится |
| `TypeError` / `ReferenceError` | ✗ | Ошибка в коде |
| `401 UNAUTHORIZED` | особо | Промежуточный обработчик ошибок аутентификации обновляет токен и повторяет вызов один раз (отдельно от механизма retry) |

Транспортный `responseStatus` (когда он присутствует) имеет приоритет над декодированными кодами ошибок при классификации повторных попыток, а любая задержка `Retry-After`, превышающая `maxDelay` или `2_147_483_647` мс, приводит к немедленному отклонению вместо бесконечного ожидания.

Пользовательская функция `shouldRetry` полностью переопределяет проверку — решение полностью за вами (сигнатура `(error, attempt) => boolean | Promise<boolean>`):

```typescript
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

await users
  .retry({
    attempts: 3,
    shouldRetry: (error, attempt) => {
      // Cap retries on timeout (it may have succeeded server-side):
      if (error instanceof TimeoutError && attempt >= 2) return false;
      // Retry network failures and 5xx:
      return error instanceof NetworkError ||
             (error instanceof TitanError && error.code >= 500);
    },
  })
  .findById(id);
```

## Интеграция с автоматическим выключателем {#circuit-breaker-integration}

Автоматический выключатель **не** является промежуточным обработчиком — он находится в `RetryManager` (текучий HTTP-интерфейс), настроенном с помощью `CircuitBreakerOptions`:

```typescript
import { RetryManager } from '@omnitron-dev/netron-browser';

const retryManager = new RetryManager({
  circuitBreaker: {
    threshold:    5,         // open after 5 failures…
    windowTime:   10_000,    // …within a 10s window
    cooldownTime: 30_000,    // try half-open after 30s
  },
});

peer.setRetryManager(retryManager);

const users = await peer.queryFluentInterface<UserService>('users@1.0.0');
await users.retry({ attempts: 3 }).findById(id);
```

Состояние выключателя проверяется **до начала `execute()`** (текущие повторные попытки проверяют `circuitRevision`, чтобы определить, не разомкнул ли выключатель другой вызов): пока он разомкнут, вызовы завершаются сбоем мгновенно — `RetryManager` выбрасывает `TitanError` с `code: ErrorCode.SERVICE_UNAVAILABLE` (сообщение `"Circuit breaker is open"`), даже не пытаясь выполнить запрос. По истечении `cooldownTime` выключатель переходит в состояние `half-open` и замыкается после `successThreshold` последовательных успешных пробных запросов (по умолчанию `3`). Класса `CircuitOpenError` не существует — проверяйте код ошибки.

## Паттерны UI для отображения ошибок {#error-ui-patterns}

### Встроенные ошибки форм (мутации) {#inline-form-errors-mutations}

`FormAlert` принимает сообщение как **children** — пропа `error` у него нет. Это различие важнее, чем кажется на первый взгляд: компонент рендерится с пустыми дочерними элементами, а не размонтируется (поэтому условный слот не вызывает сдвига макета), и объявляет себя с атрибутами `role="alert"`, `aria-live="assertive"` и `aria-atomic="true"`. Следовательно, передача объекта ошибки в несуществующий проп создаст оповещение, которое скринридер озвучит как пустое — тишина там, где должно быть сообщение о сбое.

```tsx
<form>
  {form.formState.errors.root && (
    <FormAlert title="Couldn't sign in">
      {form.formState.errors.root.message}
    </FormAlert>
  )}
  <Field name="email" />
  <Field name="password" />
</form>
```

### Ошибка уровня страницы (сбой запроса) {#page-level-error-query-failure}

```tsx
if (errorStatus(error) === ErrorCode.NOT_FOUND) {
  return <EmptyContent
    title="Not found"
    description="The thing you're looking for doesn't exist."
    action={<Button onClick={() => navigate('/')}>Home</Button>}
  />;
}

if (error) {
  return <EmptyContent
    title="Something broke"
    description={error.message}
    action={<Button onClick={() => refetch()}>Try again</Button>}
  />;
}
```

### Всплывающее уведомление (фоновый сбой) {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof Error ? error.message : 'unknown'}`);
  },
});
```

Всплывающие уведомления подходят для **фоновых событий** (не удалось автосохранение, ошибка вебхука); карточки уровня страницы — для основного контента; встроенные предупреждения — для отправки форм.

## Предохранители (Error Boundaries) {#error-boundaries}

Для синхронных ошибок рендеринга (редких при правильно организованной загрузке данных):

```tsx
import Button from '@mui/material/Button';
import { EmptyContent, ErrorBoundary } from '@omnitron-dev/prism';

<ErrorBoundary
  fallback={({ error, resetErrorBoundary }) => (
    <EmptyContent
      title="Something broke"
      description={error.message}
      action={<Button onClick={resetErrorBoundary}>Reload section</Button>}
    />
  )}
  onError={(error, info) => recordRenderFailure(error, info)}
>
  <SuspectComponent />
</ErrorBoundary>
```

Предохранитель перехватывает только ошибки **времени рендеринга** — асинхронные сбои проходят через стандартный поток `error` в `useQuery`.

## Глобальная обработка ошибок {#global-error-handling}

`NetronClient` и `HttpClient` не предоставляют слушатель `.on('error', ...)` (а `WebSocketClient` / `NetronReactClient` генерируют событие `'error'` только при ошибках сокетного соединения без контекста RPC). Чтобы отслеживать сбои RPC глобально во всех вызовах, зарегистрируйте обработчик этапа `MiddlewareStage.ERROR` (или `createAuthErrorMiddleware` для обработки 401/403/429):

```typescript
import { MiddlewareStage, type MiddlewareFunction } from '@omnitron-dev/netron-browser';
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

const globalErrorObserver: MiddlewareFunction = async (ctx, next) => {
  if (errorStatus(ctx.error) === ErrorCode.UNAUTHORIZED) {
    auth.clearAuth();
    navigate('/sign-in');
  } else if (ctx.error) {
    reportToSentry(ctx.error, { service: ctx.service, method: ctx.method });
  }
  await next();
};

client.use(globalErrorObserver, { name: 'global-errors', priority: 150 }, MiddlewareStage.ERROR);
```

Используйте с осторожностью — большинство ошибок следует обрабатывать в месте вызова, где контекст гораздо полнее.

## Отправка отчётов в Sentry {#reporting-to-sentry}

```typescript
import {
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  Sentry.withScope((scope) => {
    scope.setTag('rpc.service', ctx.service);
    scope.setTag('rpc.method',  ctx.method);
    scope.setContext('rpc',     { args: ctx.args });
    Sentry.captureException(ctx.error);   // populated in the error stage
  });
  await next();        // re-throw
};

// Register on the error stage:
client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

Отфильтровывайте шум — не отправляйте `NOT_FOUND` или `UNAUTHORIZED`, это не баги.

## Антипаттерны {#anti-patterns}

- **Перехват `Error` в общем виде без проверки статуса/кода.** Используйте `errorStatus(e)` (или проверяйте `e instanceof TitanError` на бинарных/пиринговых транспортах и `(e as HttpRefusalError).status` в `HttpClient`), чтобы корректно маршрутизировать 401/403/404/422/503.
- **Сведение любой ошибки к сообщению «Что-то пошло не так».** Пользователи не получают полезной информации, с которой можно действовать; проверяйте `code` и обрабатывайте соответственно.
- **Повторные попытки при `4xx`.** Это не поможет и лишь окончательно выведет пользователя из терпения.
- **Логирование полных деталей `TitanError` на стороне клиента.** Серверные подробности могут содержать конфиденциальную информацию; логируйте `code` + `message`.
- **Выбрасывание пользовательских классов ошибок без их регистрации.** Сетевой формат сохраняет только те классы, о которых знает принимающая сторона; для ошибок уровня приложения наследуйте `TitanError` и убедитесь, что обе стороны импортируют одно и то же определение.
- **Отсутствие UI ошибки для `useQuery`.** При сбое бэкенда пользователи будут видеть бесконечный индикатор загрузки; всегда обрабатывайте `isError`.

## Лучшие практики {#best-practices}

- **Выбирайте ветку по `code`, а не по `message`.** Сообщения предназначены для чтения человеком, а коды стабильны.
- **Показывайте ошибки уровня поля рядом с полями**; ошибки уровня формы — над формой; временные/фоновые ошибки — во всплывающих уведомлениях.
- **Подключите `sentryMiddleware` один раз** для глобальной отправки отчётов; пусть UI-обработкой занимаются места вызова.
- **Сочетайте повторные попытки с автоматическим выключателем.** Настройте `RetryManager` с `circuitBreaker`, чтобы повторные попытки не усиливали нагрузку от сбоев на проблемный бэкенд.
- **Помечайте идемпотентные вызовы флагом `idempotent: true`.** Стандартный текучий механизм повторов повторяет неоднозначные сбои (`429`, `5xx`, `408`, сброс соединения, таймаут) только для идемпотентных вызовов — мутации остаются в безопасности.
- **Учитывайте `Retry-After`** при `TOO_MANY_REQUESTS` — текучий `RetryManager` считывает его автоматически; делайте это вручную, если пишете собственный цикл повторных попыток.

## Смотрите также {#see-also}

- [Titan / Каталог ошибок](../../titan/modules/errors-catalog.mdx) — полный справочник серверных ошибок
- [Браузерный клиент / Текучий HTTP-интерфейс](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — текучие повторные попытки и автоматический выключатель
- [Промежуточные обработчики / Что не является middleware](./middleware.md#not-middleware) — почему повторные попытки, кэширование и автоматический выключатель не реализованы как middleware
- [Аутентификация / Обработка 401](./auth.md#auto-refresh-flow)

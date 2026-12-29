---
sidebar_position: 9
id: "ru/frontend/netron/errors"
slug: "/ru/docs/frontend/netron/errors"
title: "Обработка ошибок"
description: "Типизированные ошибки при передаче по сети, классификация повторных попыток и шаблоны восстановления."
locale: "ru"
canonicalId: "frontend/netron/errors"
canonicalSha256: "29a9f9e65955be99"
---

# Обработка ошибок {#error-handling}

Удалённые сбои используют `TitanError` и стабильный числовой код `code`. Бинарный RPC способен восстановить зарегистрированный конструктор; HTTP-клиенты не гарантируют сохранение исходного серверного подкласса. Ветвите логику по `code`, а не по имени конструктора или тексту сообщения.

## TitanError {#titanerror}

`TitanError` и `ErrorCode` экспортируются из подпути `/errors`, а не из корня пакета. Корень экспортирует ошибки транспортного уровня (`NetronError`, `ConnectionError`, `TimeoutError`, …) — те, которые выбрасывает сам клиент, — тогда как `/errors` содержит то, что прислал сервер, включая `ErrorCode`, фабрику `Errors` и `toTitanError`.

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (!(e instanceof TitanError)) throw e;

  switch (e.code) {
    case ErrorCode.NOT_FOUND:         return null;
    case ErrorCode.UNAUTHORIZED:      return reauth();
    case ErrorCode.FORBIDDEN:         return showAccessDenied();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    case ErrorCode.VALIDATION_ERROR:  return showFieldErrors(e.details?.errors);
    case ErrorCode.SERVICE_UNAVAILABLE: return showOutage();
    case ErrorCode.REQUEST_TIMEOUT:   return showTimeout();
    default:                          throw e;
  }
}
```

Полное перечисление `ErrorCode` зеркально отражает коды состояния HTTP — полный справочник смотрите в разделе [Titan / Каталог ошибок](../../titan/modules/errors-catalog.mdx).

## Контракт HTTP-ошибок {#http-error-contract}

HTTP-клиенты для Node и браузера используют общий декодер в `netron-protocol` (`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). Пути узла, соединения и подсказок на уровне отдельного запроса сохраняют числовые коды, строки с десятичными кодами и общие символьные коды вроде `FORBIDDEN`. Символы уровня приложения остаются в `details.errorCode`; их числовая категория определяется по HTTP-статусу. `TitanError.responseStatus` фиксирует фактический транспортный HTTP-статус отдельно от сопоставленного `httpStatus` (он опускается в сетевых конвертах RPC, чтобы код ограничения частоты внутри полезной нагрузки HTTP 503 не мог выдать себя за отказ 429 до начала выполнения). Для ответов HTTP `429` и `503` функция `decodeHttpError` разбирает `Retry-After` с помощью `parseRetryAfterMs` и объединяет большее окно ожидания в `details.retryAfter`; `retryDelayFloorMs(error)` вычисляет общий нижний предел в миллисекундах (возвращая `Infinity` при некорректных или отрицательных значениях, чтобы вызывающий код повторных попыток никогда не планировал немедленный таймер), а `TitanError.getRetryStrategy()` отклоняет задержки свыше `2_147_483_647` мс. Некорректные коды приводятся к категории сбоя, но никогда не к `NaN` или статусу успеха. Заголовки `X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` и `X-Span-Id` остаются доступными в объекте ошибки для диагностики, включая сбои аутентификации и ограничения частоты запросов.

Отказ в доступе остаётся 403; недоступность центра полномочий остаётся 503. Это различие определяет как сообщение, показываемое оператору, так и решение, которое может принять агент. Не повторяйте отклонённую мутацию и не трактуйте таймаут как доказательство отмены операции. Крайний срок запроса включает чтение тела ответа, а не только получение его заголовков; один истёкший запрос не отменяет другой запрос на том же соединении.

## Ошибки транспортного уровня {#transport-level-errors}

Ошибки, которые не приходят из серверной системы `TitanError`:

| Класс | Когда возникает | Восстановима? |
| ----- | --------------- | :-----------: |
| `NetworkError` | Сбой DNS, отказ в соединении, браузер не в сети | ✓ (часто) |
| `TimeoutError` | Запрос превысил `timeout` | ⚠ (иногда) |
| `ConnectionError` | Ошибка обновления до WS; недействительный HTTP-сертификат | ✗ |
| `TransportError` | Общий сбой транспортного уровня | ⚠ |

Они экспортируются из корня пакета вместе с остальными классами ошибок Netron (`NetronError`, `ProtocolError`, `ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`, `SerializationError`).

> Класса `CircuitOpenError` **не существует**. Когда автоматический выключатель текучего HTTP-интерфейса разомкнут, он выбрасывает `TitanError` с `code: ErrorCode.SERVICE_UNAVAILABLE` (сообщение `"Circuit breaker is open"`) — проверяйте код, а не класс.

```typescript
import { NetworkError, TimeoutError, ConnectionError }
  from '@omnitron-dev/netron-browser';
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById(id);
} catch (e) {
  if (e instanceof NetworkError) {
    return showOfflineBanner();
  }
  if (e instanceof TimeoutError) {
    return showSlowNetworkWarning();
  }
  // Circuit breaker open (fluent HTTP interface):
  if (e instanceof TitanError && e.code === ErrorCode.SERVICE_UNAVAILABLE) {
    return showServiceUnavailable();
  }
  throw e;
}
```

## Ошибки в `useQuery` / `useMutation` {#errors-in-usequery--usemutation}

Ошибки попадают в поле `error`:

```tsx
const { data, error, isError } = users.getUser.useQuery([id]);

if (isError) {
  if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

Для мутаций:

```tsx
const invite = users.invite.useMutation({
  onError: (error) => {
    if (error instanceof TitanError && error.code === ErrorCode.VALIDATION_ERROR) {
      for (const fieldErr of error.details?.errors ?? []) {
        form.setError(fieldErr.path, { type: 'server', message: fieldErr.message });
      }
    } else {
      toast.error('Could not send invite');
    }
  },
});
```

## Серверные ошибки валидации {#server-side-validation-errors}

Когда серверный декоратор `@Validate({ input: schema })` отклоняет данные, ошибка содержит детализацию на уровне полей:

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
  if (e instanceof TitanError && e.code === ErrorCode.VALIDATION_ERROR) {
    for (const err of e.details?.errors ?? []) {
      form.setError(err.path as any, { type: 'server', message: err.message });
    }
    return;
  }
  form.setError('root', { message: 'Something went wrong' });
}
```

Ошибка появится под соответствующим компонентом `<Field>` точно так же, как клиентские ошибки — никакой отдельной ветки UI не требуется.

## Классификация повторных попыток {#retry-classification}

Механизм повторных попыток текучего HTTP-интерфейса (`RetryOptions`, через `.retry({ ... })`) поставляется с функцией `shouldRetry` по умолчанию, которая классифицирует сбои по тому, гарантированно ли запрос не дошёл до сервера, или же это *неоднозначный* сбой, при котором запрос мог быть обработан. Неоднозначные сбои повторяются **только если вы пометили вызов как `idempotent: true`**, поэтому мутация никогда не выполнится повторно незаметно для вас:

| Сбой | Повторяется по умолчанию? | Почему |
| ---- | :-----------------------: | ------ |
| Отказ в соединении / DNS / недоступность | ✓ | Запрос гарантированно не дошёл до сервера |
| `429 TOO_MANY_REQUESTS` | только при `idempotent` | Обработчик или хук после вызова может вернуть `429` уже после фиксации записи; учитывает `Retry-After` (`retryDelayFloorMs`) |
| Сброс соединения / таймаут | только при `idempotent` | Неоднозначный сбой — запрос мог быть обработан |
| `5xx` (сервер) / `408` | только при `idempotent` | Неоднозначный сбой |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | только при `idempotent` | Неоднозначный сбой |
| Прочие `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Детерминированная ошибка клиента — результат не изменится |
| `TypeError` / `ReferenceError` | ✗ | Ошибка в коде |
| `401 UNAUTHORIZED` | особое поведение | Middleware ошибок аутентификации обновляет токен и повторяет вызов один раз (отдельно от механизма retry) |

Транспортный `responseStatus` (при наличии) имеет приоритет над декодированными кодами ошибок при классификации повторных попыток, а любая задержка `Retry-After`, превышающая `maxDelay` или `2_147_483_647` мс, отклоняется немедленно вместо бесконечного ожидания.

Пользовательская функция `shouldRetry` полностью переопределяет это правило — решение остаётся за вами (сигнатура `(error, attempt) => boolean | Promise<boolean>`):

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
  .api.findById(id);
```

## Интеграция с автоматическим выключателем {#circuit-breaker-integration}

Автоматический выключатель — это **не** middleware; он встроен в `RetryManager` (текучий HTTP-интерфейс), настраиваемый через `CircuitBreakerOptions`:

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
await users.retry({ attempts: 3 }).api.findById(id);
```

Выключатель проверяется **перед каждой попыткой**: пока он разомкнут, вызовы завершаются отказом без задержки — `RetryManager` выбрасывает `TitanError` с `code: ErrorCode.SERVICE_UNAVAILABLE` (сообщение `"Circuit breaker is open"`), даже не пытаясь отправить запрос. По истечении `cooldownTime` выполняется один пробный запрос; при успехе выключатель замыкается. Класса `CircuitOpenError` не существует — проверяйте код ошибки.

## Шаблоны отображения ошибок в UI {#error-ui-patterns}

### Встроенные ошибки форм (мутации) {#inline-form-errors-mutations}

`FormAlert` принимает сообщение как **children** — проп `error` отсутствует. Это различие важнее, чем кажется: компонент рендерится с пустым содержимым вместо размонтирования (поэтому условный слот не вызывает сдвига макета) и объявляет себя с помощью `role="alert"`, `aria-live="assertive"` и `aria-atomic="true"`. Таким образом, передача объекта ошибки в несуществующий проп создаёт оповещение, которое скринридер озвучит как пустое — тишина там, где должно быть сообщение о сбое.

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
if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
  return <EmptyContent
    illustration="error-404"
    title="Not found"
    description="The thing you're looking for doesn't exist."
    action={<Button onClick={() => navigate('/')}>Home</Button>}
  />;
}

if (error) {
  return <EmptyContent
    illustration="error-500"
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
    toast.error(`Save failed: ${error instanceof TitanError ? error.message : 'unknown'}`);
  },
});
```

Всплывающие уведомления подходят для **фоновых событий** (сбой автосохранения, ошибка вебхука); карточки уровня страницы — для основного контента; встроенные оповещения — для отправки форм.

## Предохранители ошибок (Error boundaries) {#error-boundaries}

Для синхронных ошибок рендеринга (редких при правильной загрузке данных):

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

```typescript
client.on('error', (error, ctx) => {
  if (error instanceof TitanError && error.code === ErrorCode.UNAUTHORIZED) {
    auth.clearAuth();
    navigate('/sign-in');
    return;
  }
  reportToSentry(error, { service: ctx.service, method: ctx.method });
});
```

Используйте с осторожностью — большинство ошибок лучше обрабатывать в месте вызова, где доступно больше контекста.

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

- **Перехват общего `Error`.** Теряется типизированная природа ошибки; всегда проверяйте `instanceof TitanError`.
- **Сведение каждой ошибки к «Что-то пошло не так».** Пользователи не получают полезной информации о дальнейших действиях; проверяйте `code` и маршрутизируйте соответственно.
- **Повторные попытки при `4xx`.** Это не поможет и лишь выведет пользователя из себя.
- **Логирование полных сведений `TitanError` на стороне клиента.** Серверные подробности могут содержать конфиденциальные данные; логируйте `code` + `message`.
- **Выбрасывание пользовательских классов ошибок без их регистрации.** Сетевой формат сохраняет только те классы, которые известны получателю; для ошибок уровня приложения наследуйте `TitanError` и убедитесь, что обе стороны импортируют одно и то же определение.
- **Отсутствие UI для ошибок в `useQuery`.** При сбое бэкенда пользователи увидят бесконечный индикатор загрузки; всегда обрабатывайте `isError`.

## Лучшие практики {#best-practices}

- **Переключайтесь по `code`, а не по `message`.** Сообщения предназначены для человека; коды стабильны.
- **Показывайте ошибки уровня поля рядом с полями**; ошибки уровня формы — над формой; временные и фоновые ошибки — во всплывающих уведомлениях.
- **Подключите `sentryMiddleware` один раз** для глобальной отправки отчётов; пусть за UI отвечают места вызова.
- **Сочетайте повторные попытки с автоматическим выключателем.** Настройте `RetryManager` с опцией `circuitBreaker`, чтобы повторы не усиливали нагрузку на сбоящий бэкенд.
- **Помечайте идемпотентные вызовы как `idempotent: true`.** Текучий механизм повторов по умолчанию повторяет неоднозначные сбои (`429`, `5xx`, `408`, сброс соединения, таймаут) только для идемпотентных вызовов — мутации остаются в безопасности.
- **Учитывайте `Retry-After`** при `TOO_MANY_REQUESTS` — текучий `RetryManager` считывает его автоматически; делайте это вручную, если пишете собственный цикл повторных попыток.

## Смотрите также {#see-also}

- [Titan / Каталог ошибок](../../titan/modules/errors-catalog.mdx) — полный справочник серверных ошибок
- [Браузерный клиент / Текучий HTTP-интерфейс](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — текучие повторы и автоматический выключатель
- [Middleware / Что не является middleware](./middleware.md#not-middleware) — почему повторы, кэш и автоматический выключатель не реализованы как middleware
- [Аутентификация / Обработка 401](./auth.md#auto-refresh-flow)

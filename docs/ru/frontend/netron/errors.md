---
sidebar_position: 9
id: "ru/frontend/netron/errors"
slug: "/ru/docs/frontend/netron/errors"
title: "Обработка ошибок"
description: "Типизированные ошибки при передаче по сети, классификация повторных попыток, паттерны восстановления."
locale: "ru"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7b51dcb9d11dec28"
---

# Обработка ошибок {#error-handling}

Форматы удалённых ошибок различаются между браузерным `HttpClient` по умолчанию и бинарными/пиринговыми транспортами:

- **`HttpClient` по умолчанию** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })`, HTTP `MultiBackendClient`) при отклонении запроса сервером выбрасывает обычный `Error`, соответствующий интерфейсу `HttpRefusalError` (`{ status?, code?, details?, retryAfterMs? }`, экспортируется **только как тип**, а не как класс времени выполнения), со строковым `code` (строкой статуса HTTP, например `'404'`, или бизнес-кодом `details.errorCode`). Тайм-ауты и сбои `fetch` выбрасывают обычный `Error` с `code: 'TIMEOUT'` или `code: 'NETWORK_ERROR'`.
- **Бинарный `WebSocketClient`** и более низкоуровневые **`HttpRemotePeer` / `HttpConnection`** воссоздают экземпляры `TitanError` (несущие числовой `ErrorCode`) и выбрасывают `NetworkError` / `TimeoutError`.

При работе с HTTP-клиентами ветвите логику по HTTP-статусу (`errorStatus(e)` из `@omnitron-dev/netron-browser/middleware`) или проверяйте `code`, а не полагайтесь на `instanceof TitanError`.

## TitanError и `errorStatus` {#titanerror}

`TitanError` и `ErrorCode` импортируются из подпути `/errors`, а не
из корня пакета. Корень экспортирует ошибки транспортного уровня
(`NetronError`, `ConnectionError`, `TimeoutError`, …), используемые в
`WebSocketClient` и `HttpRemotePeer`, тогда как `/errors` содержит
`TitanError`, `ErrorCode`, фабрику `Errors` и `toTitanError`.

Использование `errorStatus(e)` работает одинаково как для `HttpClient`
(`HttpRefusalError`), так и для `WebSocketClient` / `HttpRemotePeer` (`TitanError`):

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

Полное перечисление `ErrorCode` повторяет коды состояния HTTP — полный справочник
см. в разделе [Titan / Каталог ошибок](../../titan/modules/errors-catalog.mdx).

## Контракт ошибок HTTP {#http-error-contract}

Клиенты HTTP для Node и браузера используют общий декодер в `netron-protocol`
(`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). Пиринговый,
канальный и основанный на подсказках для отдельных запросов пути сохраняют числовые коды,
десятичные строки кодов и общие символьные коды, такие как `FORBIDDEN`. Символы, специфичные
для конкретного приложения, остаются в `details.errorCode`; их числовая категория определяется
по статусу HTTP. `TitanError.responseStatus` записывает фактический транспортный статус HTTP
отдельно от сопоставленного `httpStatus` (он исключается из конвертов RPC по сети, чтобы код
ограничения частоты запросов внутри полезной нагрузки HTTP 503 не мог выдать себя за предварительный
отказ 429 до выполнения). Для ответов HTTP `429` и `503` функция `decodeHttpError` разбирает
`Retry-After` с помощью `parseRetryAfterMs` и объединяет более длительное окно в
`details.retryAfter`; `retryDelayFloorMs(error)` вычисляет общую нижнюю границу в миллисекундах
(возвращая `Infinity` при некорректных или отрицательных значениях, чтобы вызывающий код с
повторными попытками никогда не планировал немедленный таймер), а `TitanError.getRetryStrategy()`
отклоняет задержки свыше `2_147_483_647` мс. `HttpClient` также экспортирует TypeScript-интерфейс
`HttpRefusalError` (из `@omnitron-dev/netron-browser` и `/client`), представляющий обычные
отклонения `Error`, включая некоррелированные отказы шлюза HTTP `429`/`503`
(`{ success: false, error }` без `id`/`data`/`result`) с необязательным полем
`retryAfterMs`, при этом строго отклоняя смешанные конверты RPC с помощью
`InvalidResponseError`.
Некорректные коды откатываются к категории сбоя — никогда к `NaN` или статусу успеха.
Заголовки `X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` и `X-Span-Id` остаются доступными
в объекте ошибки для диагностики, включая ошибки аутентификации и ограничения частоты запросов.

Отказ в доступе остаётся кодом 403; сбой службы авторизации остаётся кодом 503. Это различие
определяет как сообщение, показываемое оператору, так и решение, которое может принять агент.
Не повторяйте отклонённую мутацию и не интерпретируйте тайм-аут как доказательство отмены.
Предельное время запроса включает чтение тела ответа, а не только получение его заголовков;
истечение срока одного запроса не отменяет другой запрос на том же соединении.

## Ошибки транспортного уровня {#transport-level-errors}

Ошибки, которые не приходят из системы `TitanError` сервера:

| Класс | Когда возникает | Восстановима ли? |
| ----- | --------------- | :---------------: |
| `NetworkError` | Сбой DNS, отказ в соединении, браузер в автономном режиме | ✓ (часто) |
| `TimeoutError` | Запрос превысил `timeout` | ⚠ (иногда) |
| `ConnectionError` | Не удалось обновление до WS; недействительный сертификат HTTP | ✗ |
| `TransportError` | Общий сбой транспортного уровня | ⚠ |

Они экспортируются из корня пакета наряду с другими классами ошибок
Netron (`NetronError`, `ProtocolError`, `ServiceError`, `MethodNotFoundError`,
`InvalidArgumentsError`, `SerializationError`).

> Класса `CircuitOpenError` **не существует**. Когда circuit breaker
> текучего (fluent) HTTP-интерфейса разомкнут, он выбрасывает `TitanError`
> с `code: ErrorCode.SERVICE_UNAVAILABLE` (сообщение
> `"Circuit breaker is open"`) — проверяйте код, а не класс.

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

Ошибки попадают в `error`:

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

## Ошибки валидации на стороне сервера {#server-side-validation-errors}

Когда сервис, обёрнутый в `ValidationMiddleware`, отклоняет запрос с `ValidationError`
(`422`), ошибка содержит подробности уровня полей в `details.errors` (обратите внимание, что
встроенная валидация входных данных `@Contract` в Netron без `ValidationMiddleware`
возвращает `400 INVALID_ARGUMENT` с минимальным сообщением — см.
[Titan / Валидация](../../titan/validation/overview.md)):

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

Ошибка появляется под соответствующим `<Field>` точно так же, как
клиентские ошибки — никакой отдельной ветки UI не требуется.

## Классификация повторных попыток {#retry-classification}

Механизм повторных попыток текучего (fluent) HTTP-интерфейса (`RetryOptions`, через
`.retry({ ... })`) поставляется с функцией `shouldRetry` по умолчанию, которая
классифицирует сбои по тому, гарантированно ли запрос не дошёл до
сервера или это *неоднозначный* сбой, при котором запрос мог быть
обработан. Неоднозначные сбои повторяются **только в том случае, если вы пометили
вызов флагом `idempotent: true`**, чтобы мутация никогда не выполнялась
повторно незаметно для вас:

| Сбой | Повторяется ли по умолчанию? | Почему |
| ---- | :--------------------------: | ------ |
| Отказ соединения / DNS / недоступность | ✓ | Запрос гарантированно не дошёл до сервера |
| `429 TOO_MANY_REQUESTS` | только если `idempotent` | Обработчик или хук после вызова может вернуть `429` уже после фиксации записи; учитывает `Retry-After` (`retryDelayFloorMs`) |
| Сброс соединения / тайм-аут | только если `idempotent` | Неоднозначно — запрос мог быть обработан |
| `5xx` (сервер) / `408` | только если `idempotent` | Неоднозначно |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | только если `idempotent` | Неоднозначно |
| Прочие `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Детерминированная клиентская ошибка — результат не изменится |
| `TypeError` / `ReferenceError` | ✗ | Ошибка программирования |
| `401 UNAUTHORIZED` | особо | Middleware ошибок авторизации обновляет токен и повторяет вызов один раз (отдельно от повторных попыток) |

Транспортный `responseStatus` (если он присутствует) имеет приоритет над декодированными
кодами ошибок при классификации повторных попыток, а любая задержка `Retry-After`, превышающая
`maxDelay` или `2_147_483_647` мс, приводит к немедленному отклонению вместо бесконечного ожидания.

Пользовательский `shouldRetry` полностью переопределяет эту проверку — решение принимаете
вы (сигнатура `(error, attempt) => boolean | Promise<boolean>`):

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

## Интеграция circuit breaker {#circuit-breaker-integration}

Circuit breaker — это **не** middleware: он живёт в `RetryManager`
(текучем HTTP-интерфейсе), настроенном с помощью `CircuitBreakerOptions`:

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

Выключатель проверяется **перед каждой попыткой**: пока он разомкнут,
вызовы завершаются сбоем немедленно — `RetryManager` выбрасывает `TitanError` с
`code: ErrorCode.SERVICE_UNAVAILABLE` (сообщение `"Circuit breaker
is open"`), даже не пытаясь выполнить запрос. По истечении `cooldownTime`
выполняется одна пробная попытка; успех замыкает выключатель обратно. Класса
`CircuitOpenError` не существует — сопоставляйте по коду.

## Паттерны UI для отображения ошибок {#error-ui-patterns}

### Встроенные ошибки форм (мутации) {#inline-form-errors-mutations}

`FormAlert` принимает сообщение как **children** — пропса `error` у него
нет. Это различие важнее, чем кажется на первый взгляд: компонент
рендерится с пустыми `children`, а не размонтируется (поэтому условный
слот не вызывает смещения макета), и объявляет себя с помощью
`role="alert"`, `aria-live="assertive"` и `aria-atomic="true"`. Передача
объекта ошибки в несуществующий проп приводит к тому, что скринридер
озвучивает пустое предупреждение — тишину там, где должно быть сообщение о сбое.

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

Всплывающие уведомления (тосты) — для **фоновых событий** (не удалось автосохранение,
ошибка вебхука); карточки уровня страницы — для основного контента; встроенные предупреждения —
для отправки форм.

## Границы ошибок (Error boundaries) {#error-boundaries}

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

Граница (boundary) перехватывает **только** ошибки этапа рендеринга — асинхронные сбои
проходят через стандартный поток `error` в `useQuery`.

## Глобальная обработка ошибок {#global-error-handling}

`NetronClient` и `HttpClient` не предоставляют слушатель `.on('error', ...)`
(а `WebSocketClient` / `NetronReactClient` генерируют `'error'` только для ошибок
сокет-соединения без контекста RPC). Чтобы отслеживать сбои RPC глобально во всех
вызовах, зарегистрируйте обработчик `MiddlewareStage.ERROR` (или
`createAuthErrorMiddleware` для обработки 401/403/429):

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

Используйте с осторожностью — большинство ошибок следует обрабатывать в месте вызова,
где доступно больше контекста.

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

Фильтруйте шум — не отправляйте отчёты для `NOT_FOUND` или `UNAUTHORIZED`,
это не баги.

## Антипаттерны {#anti-patterns}

- **Перехват `Error` в общем виде без проверки статуса/кода.** Используйте `errorStatus(e)` (или проверяйте `e instanceof TitanError` на бинарных/пиринговых транспортах и `(e as HttpRefusalError).status` в `HttpClient`), чтобы корректно маршрутизировать 401/403/404/422/503.
- **Превращение каждой ошибки в «Что-то пошло не так».** Пользователи не получают
  полезной информации для действий; проверяйте `code` и реагируйте соответствующим образом.
- **Повторные попытки при `4xx`.** Это не поможет и лишь лишит пользователя
  всякого терпения.
- **Логирование полных деталей `TitanError` на стороне клиента.** Подробности
  с сервера могут быть конфиденциальными; логируйте только `code` + `message`.
- **Выбрасывание пользовательских классов ошибок без их регистрации.**
  Сетевой формат сохраняет только классы, о которых знает получатель;
  для ошибок конкретного приложения наследуйтесь от `TitanError` и убедитесь,
  что обе стороны импортируют одно и то же определение.
- **Отсутствие UI ошибки для `useQuery`.** При сбое бэкенда пользователи увидят
  бесконечный спиннер; всегда обрабатывайте `isError`.

## Лучшие практики {#best-practices}

- **Ветвите логику по `code`, а не по `message`.** Сообщения предназначены
  для чтения человеком; коды стабильны.
- **Показывайте ошибки уровня поля рядом с полями**; ошибки уровня формы —
  над формой; временные/фоновые ошибки — во всплывающих уведомлениях.
- **Подключите `sentryMiddleware` один раз** для глобальной отправки отчётов;
  пусть UI обрабатывается в местах вызова.
- **Сочетайте повторные попытки с circuit breaker.** Настраивайте
  `RetryManager` с `circuitBreaker`, чтобы повторные попытки не усиливали
  нагрузку от сбоев на нездоровый бэкенд.
- **Помечайте идемпотентные вызовы флагом `idempotent: true`.** Повторные попытки
  текучего интерфейса по умолчанию повторяют неоднозначные сбои (`429`, `5xx`, `408`,
  сброс соединения, тайм-аут) только для идемпотентных вызовов — мутации остаются в безопасности.
- **Учитывайте `Retry-After`** при `TOO_MANY_REQUESTS` — текучий `RetryManager`
  читает его автоматически; если пишете собственный цикл повторных попыток,
  делайте это вручную.

## См. также {#see-also}

- [Titan / Каталог ошибок](../../titan/modules/errors-catalog.mdx) — полный справочник серверных ошибок
- [Браузерный клиент / Текучий HTTP-интерфейс](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — текучие повторные попытки и circuit breaking
- [Middleware / Не middleware](./middleware.md#not-middleware) — почему повторные попытки, кэширование и circuit breaking не являются middleware
- [Аутентификация / Обработка 401](./auth.md#auto-refresh-flow)

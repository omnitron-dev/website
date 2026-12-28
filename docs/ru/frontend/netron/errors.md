---
sidebar_position: 9
id: "ru/frontend/netron/errors"
slug: "/ru/docs/frontend/netron/errors"
title: "Обработка ошибок"
description: "Типизированные ошибки по сети, классификация повторных попыток, паттерны восстановления."
locale: "ru"
canonicalId: "frontend/netron/errors"
canonicalSha256: "ebaf3bbaf26bf607"
---

# Обработка ошибок {#error-handling}

Удалённые сбои используют `TitanError` и стабильный числовой `code`. Бинарный RPC может
восстанавливать зарегистрированный конструктор; HTTP-клиенты не гарантируют сохранение
исходного серверного подкласса. Ветвите логику по `code`, а не по имени конструктора или
сообщению об ошибке.

## TitanError {#titanerror}

`TitanError` и `ErrorCode` импортируются из подпути `/errors`, а не из корня
пакета. Корень пакета экспортирует ошибки транспортного уровня (`NetronError`,
`ConnectionError`, `TimeoutError`, …) — те, что выбрасывает сам клиент, —
тогда как `/errors` содержит то, что прислал сервер, включая `ErrorCode`,
фабрику `Errors` и `toTitanError`.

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

Полное перечисление `ErrorCode` зеркально соответствует кодам состояния HTTP —
полный справочник смотрите в разделе
[Titan / Каталог ошибок](../../titan/modules/errors-catalog.mdx).

## Контракт HTTP-ошибок {#http-error-contract}

HTTP-клиенты для Node и браузера используют общий декодер из `netron-protocol`.
Пути пиров, соединений и подсказок на уровне отдельного запроса сохраняют числовые
коды, десятичные строковые коды и общие символьные коды, такие как `FORBIDDEN`.
Специфичные для приложения символы остаются в `details.errorCode`; их числовая
категория определяется по статусу HTTP. Некорректные коды приводятся к категории
сбоя — никогда к `NaN` или успешному статусу. Заголовки `X-Request-Id`,
`X-Correlation-Id`, `X-Trace-Id` и `X-Span-Id` остаются доступными в объекте
ошибки для диагностики, включая сбои аутентификации и ограничения частоты запросов.

Отказ в доступе остаётся кодом 403; недоступность центра авторизации остаётся кодом 503.
Это различие определяет как сообщение, которое увидит оператор, так и решение,
которое сможет принять агент. Не повторяйте отклонённую мутацию и не интерпретируйте
таймаут как доказательство отмены операции. Дедлайн запроса включает чтение тела
ответа, а не только получение его заголовков; истечение времени одного запроса не
отменяет другой запрос в том же соединении.

## Ошибки транспортного уровня {#transport-level-errors}

Ошибки, которые приходят не из серверной системы `TitanError`:

| Класс | Когда возникает | Восстановима? |
| ----- | ---- | :----------: |
| `NetworkError` | Сбой DNS, отказ в соединении, браузер не в сети | ✓ (часто) |
| `TimeoutError` | Запрос превысил `timeout` | ⚠ (иногда) |
| `ConnectionError` | Ошибка обновления до WS; недействительный HTTP-сертификат | ✗ |
| `TransportError` | Общий сбой транспортного уровня | ⚠ |

Они экспортируются из корня пакета вместе с остальными классами ошибок
Netron (`NetronError`, `ProtocolError`, `ServiceError`, `MethodNotFoundError`,
`InvalidArgumentsError`, `SerializationError`).

> Класса `CircuitOpenError` **не существует**. Когда автоматический выключатель
> (circuit breaker) fluent HTTP-интерфейса разомкнут, он выбрасывает `TitanError`
> с `code: ErrorCode.SERVICE_UNAVAILABLE` (сообщение `"Circuit breaker is open"`) —
> проверяйте код ошибки, а не класс.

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

Ошибки попадают в `error`:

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

Когда серверный декоратор `@Validate({ input: schema })` отклоняет запрос,
ошибка содержит детали на уровне отдельных полей:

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

Ошибка отображается под соответствующим компонентом `<Field>` точно так же, как
и клиентские ошибки — без какой-либо специальной логики в UI.

## Классификация повторных попыток {#retry-classification}

Механизм повторных попыток fluent HTTP-интерфейса (`RetryOptions`, через
`.retry({ ... })`) поставляется со встроенной функцией `shouldRetry` по умолчанию,
которая классифицирует сбои по принципу: гарантированно ли запрос не дошёл до
сервера, либо это *неоднозначный* сбой, при котором запрос мог быть обработан.
Неоднозначные сбои повторяются **только если вы пометили вызов как
`idempotent: true`**, благодаря чему мутация никогда не выполнится повторно
незаметно для вас:

| Сбой | Повторяется по умолчанию? | Почему |
| ------- | :-----------------: | --- |
| Отказ в соединении / DNS / узел недоступен | ✓ | Запрос гарантированно не дошёл до сервера |
| `429 TOO_MANY_REQUESTS` | ✓ | Сервер отклонил запрос без обработки; учитывается `Retry-After` |
| Сброс соединения / таймаут | только при `idempotent` | Неоднозначный сбой — запрос мог быть обработан |
| `5xx` (сервер) / `408` | только при `idempotent` | Неоднозначный сбой |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | только при `idempotent` | Неоднозначный сбой |
| Прочие `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Детерминированная ошибка клиента — повтор не изменит результат |
| `TypeError` / `ReferenceError` | ✗ | Ошибка в коде |
| `401 UNAUTHORIZED` | особое поведение | Middleware ошибок авторизации обновляет токен и повторяет вызов один раз (отдельно от механизма retry) |

Пользовательская функция `shouldRetry` полностью переопределяет это правило —
решение принимаете вы (сигнатура `(error, attempt) => boolean | Promise<boolean>`):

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

## Интеграция с circuit breaker {#circuit-breaker-integration}

Автоматический выключатель (circuit breaker) **не является** middleware — он
располагается в `RetryManager` (fluent HTTP-интерфейс), настраиваемом с помощью
`CircuitBreakerOptions`:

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

Состояние выключателя проверяется **перед каждой попыткой**: пока он разомкнут,
вызовы завершаются отказом мгновенно — `RetryManager` выбрасывает `TitanError` с
`code: ErrorCode.SERVICE_UNAVAILABLE` (сообщение `"Circuit breaker is open"`),
не пытаясь выполнить запрос. По истечении `cooldownTime` запускается одна
пробная попытка; успех замыкает выключатель. Класса `CircuitOpenError` не
существует — ориентируйтесь на код.

## Паттерны UI для отображения ошибок {#error-ui-patterns}

### Встроенные ошибки форм (мутации) {#inline-form-errors-mutations}

`FormAlert` принимает сообщение как **children** — пропа `error` у него нет. Это
различие важнее, чем кажется на первый взгляд: компонент рендерится с пустым
children вместо размонтирования (поэтому условный слот не вызывает сдвига макета)
и объявляет себя с атрибутами `role="alert"`, `aria-live="assertive"` и
`aria-atomic="true"`. Передача объекта ошибки в несуществующий проп приведёт к
тому, что скринридер озвучит пустое предупреждение — тишину там, где должно быть
сообщение о сбое.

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

### Toast-уведомление (фоновый сбой) {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof TitanError ? error.message : 'unknown'}`);
  },
});
```

Используйте toast-уведомления для **фоновых событий** (не удалось автосохранение,
ошибка вебхука); карточки уровня страницы — для основного контента; встроенные
предупреждения — для отправки форм.

## Error boundaries {#error-boundaries}

Для синхронных ошибок рендеринга (при правильной загрузке данных возникают редко):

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

Граница (boundary) перехватывает только ошибки **этапа рендеринга** —
асинхронные сбои проходят через стандартный поток `error` в `useQuery`.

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

Используйте экономно — большинство ошибок следует обрабатывать в месте вызова,
где контекст богаче.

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

Отфильтровывайте шум — не отправляйте `NOT_FOUND` или `UNAUTHORIZED`, это не
баги.

## Антипаттерны {#anti-patterns}

- **Перехват обобщённого `Error`.** Теряется типизированная сущность ошибки;
  всегда проверяйте `instanceof TitanError`.
- **Сведение любой ошибки к «Что-то пошло не так».** Пользователи не получают
  полезной информации; проверяйте `code` и реагируйте соответственно.
- **Повторные попытки при `4xx`.** Это не поможет и лишь окончательно выведет
  пользователя из терпения.
- **Логирование полных деталей `TitanError` на стороне клиента.** Серверные
  детали могут быть конфиденциальными; логируйте только `code` + `message`.
- **Выброс пользовательских классов ошибок без их регистрации.** Сетевой формат
  сохраняет только классы, о которых знает получатель; для специфичных для
  приложения ошибок наследуйтесь от `TitanError` и убедитесь, что обе стороны
  импортируют одно и то же определение.
- **Отсутствие UI для ошибок в `useQuery`.** При сбое бэкенда пользователи видят
  бесконечный спиннер; всегда обрабатывайте `isError`.

## Лучшие практики {#best-practices}

- **Ветвитесь по `code`, а не по `message`.** Сообщения предназначены для
  людей; коды стабильны.
- **Показывайте ошибки уровня поля рядом с полями**; ошибки уровня формы — над
  формой; временные и фоновые ошибки — в toast-уведомлениях.
- **Подключите `sentryMiddleware` один раз** для глобальной отправки отчётов;
  пусть UI-обработкой занимаются места вызова.
- **Сочетайте повторные попытки с circuit breaker.** Настраивайте
  `RetryManager` с `circuitBreaker`, чтобы повторы не усиливали нагрузку на
  неисправный бэкенд.
- **Помечайте идемпотентные вызовы флагом `idempotent: true`.** Механизм
  повторных попыток по умолчанию повторяет неоднозначные сбои (5xx / сброс /
  таймаут) только для идемпотентных вызовов — мутации остаются в безопасности.
- **Учитывайте заголовок `Retry-After`** при `TOO_MANY_REQUESTS` — fluent
  `RetryManager` считывает его автоматически; делайте это вручную, если пишете
  собственный цикл повторных попыток.

## См. также {#see-also}

- [Titan / Каталог ошибок](../../titan/modules/errors-catalog.mdx) — полный справочник серверных ошибок
- [Браузерный клиент / Fluent HTTP-интерфейс](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — fluent-механизмы повторных попыток и circuit breaking
- [Middleware / Что не является middleware](./middleware.md#not-middleware) — почему retry, кеширование и circuit breaking не являются middleware
- [Авторизация / Обработка 401](./auth.md#auto-refresh-flow)

---
sidebar_position: 9
id: "uk/frontend/netron/errors"
slug: "/uk/docs/frontend/netron/errors"
title: "Обробка помилок"
description: "Типізовані помилки в мережевому протоколі, класифікація повторних спроб, патерни відновлення."
locale: "uk"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7906363a7db07ca6"
---

# Обробка помилок {#error-handling}

Формати віддалених помилок відрізняються між стандартним браузерним `HttpClient` та бінарними або peer-транспортами:

- **Стандартний `HttpClient`** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })`, HTTP `MultiBackendClient`) при відхиленні запиту сервером викидає звичайний `Error`, що відповідає інтерфейсу `HttpRefusalError` (`{ status?, code?, details?, retryAfterMs? }`, експортується **лише як тип**, а не як клас часу виконання), із рядковим полем `code` (рядок HTTP-статусу, наприклад `'404'`, або бізнес-код `details.errorCode`). Таймаути та збої `fetch` викидають звичайний `Error` із `code: 'TIMEOUT'` або `code: 'NETWORK_ERROR'`.
- **Бінарний `WebSocketClient`** та нижньорівневі **`HttpRemotePeer` / `HttpConnection`** відновлюють екземпляри `TitanError` (із числовим `ErrorCode`) і викидають `NetworkError` / `TimeoutError`.

Розгалужуйте логіку за HTTP-статусом (`errorStatus(e)` з `@omnitron-dev/netron-browser/middleware`) або перевіряйте `code`, замість того щоб покладатися на `instanceof TitanError` у HTTP-клієнтах.

## TitanError та `errorStatus` {#titanerror}

`TitanError` та `ErrorCode` імпортуються з підшляху `/errors`, а не з
кореня пакета. Корінь експортує помилки транспортного рівня
(`NetronError`, `ConnectionError`, `TimeoutError`, …), які використовуються в
`WebSocketClient` та `HttpRemotePeer`, тоді як `/errors` містить
`TitanError`, `ErrorCode`, фабрику `Errors` та `toTitanError`.

Використання `errorStatus(e)` працює однаково як для `HttpClient`
(`HttpRefusalError`), так і для `WebSocketClient` / `HttpRemotePeer` (`TitanError`):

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

Повний enum `ErrorCode` повторює коди HTTP-статусів — повний довідник див. у
[Titan / Каталог помилок](../../titan/modules/errors-catalog.mdx).

## Контракт HTTP-помилок {#http-error-contract}

Node- та браузерні HTTP-клієнти спільно використовують декодер у `netron-protocol`
(`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). Шляхи peer,
з'єднання та підказок на рівні окремого запиту зберігають числові коди, десяткові
рядки кодів та спільні символьні коди на кшталт `FORBIDDEN`. Специфічні для
застосунку символи залишаються в `details.errorCode`; їхня числова категорія
визначається з HTTP-статусу.
`TitanError.responseStatus` фіксує фактичний транспортний HTTP-статус окремо
від зіставленого `httpStatus` (він не включається до мережевих RPC-конвертів,
щоб код обмеження частоти запитів усередині корисного навантаження HTTP 503 не міг
маскуватися під відмову 429 до початку виконання). Для відповідей HTTP `429` і `503`
`decodeHttpError` розбирає заголовок `Retry-After` за допомогою `parseRetryAfterMs`
і об'єднує довше вікно в `details.retryAfter`; `retryDelayFloorMs(error)` обчислює
зведений нижній поріг у мілісекундах (повертаючи `Infinity` при некоректних або
від'ємних значеннях, щоб ініціатори повторних спроб ніколи не планували негайний
таймер), а `TitanError.getRetryStrategy()` відхиляє затримки, що перевищують
`2_147_483_647` мс. `HttpClient` також експортує TypeScript-інтерфейс `HttpRefusalError` (з
`@omnitron-dev/netron-browser` та `/client`), який описує звичайні відмови `Error`,
включно з некорельованими відмовами шлюзу HTTP `429`/`503`
(`{ success: false, error }` без `id`/`data`/`result`) з необов'язковим полем
`retryAfterMs`, водночас суворо відхиляючи змішані RPC-конверти з помилкою
`InvalidResponseError`.
Некоректні коди відкочуються до категорії збою, а не до `NaN` чи успішного статусу.
Заголовки `X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` та `X-Span-Id`
залишаються доступними на об'єкті помилки для діагностики, включно зі збоями
автентифікації та обмеження частоти запитів.

Відмова в доступі залишається 403; недоступність центру авторизації залишається 503.
Це розрізнення визначає як повідомлення, що показується оператору, так і рішення,
яке може ухвалити агент.
Не повторюйте відхилену мутацію і не трактуйте таймаут як доказ скасування.
Дедлайн запиту включає читання тіла відповіді, а не лише отримання її заголовків;
один запит із вичерпаним часом очікування не скасовує інший запит у тому самому з'єднанні.

## Помилки транспортного рівня {#transport-level-errors}

Помилки, які не надходять із серверної системи `TitanError`:

| Клас | Коли виникає | Чи можна відновитися? |
| ----- | ---- | :----------: |
| `NetworkError` | Збій DNS, відхилення з'єднання, браузер офлайн | ✓ (часто) |
| `TimeoutError` | Запит перевищив `timeout` | ⚠ (іноді) |
| `ConnectionError` | Не вдалося оновити WS; недійсний HTTP-сертифікат | ✗ |
| `TransportError` | Загальний збій транспортного рівня | ⚠ |

Вони експортуються з кореня пакета разом з іншими класами
помилок Netron (`NetronError`, `ProtocolError`,
`ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`,
`SerializationError`).

> Класу `CircuitOpenError` **не існує**. Коли автоматичний вимикач (circuit breaker)
> fluent HTTP-інтерфейсу розімкнений, він викидає `TitanError`
> із `code: ErrorCode.SERVICE_UNAVAILABLE` (повідомлення
> `"Circuit breaker is open"`) — перевіряйте код, а не клас.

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

## Помилки в `useQuery` / `useMutation` {#errors-in-usequery--usemutation}

Помилки потрапляють у властивість `error`:

```tsx
const { data, error, isError } = users.getUser.useQuery([id]);

if (isError) {
  if (errorStatus(error) === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

Для мутацій:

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

## Помилки серверної валідації {#server-side-validation-errors}

Коли сервіс, обгорнутий у `ValidationMiddleware`, відхиляє запит із `ValidationError`
(`422`), помилка містить деталі на рівні полів у `details.errors` (зверніть увагу, що
вбудована валідація вхідних даних Netron `@Contract` без `ValidationMiddleware`
повертає `400 INVALID_ARGUMENT` із мінімальним повідомленням — див.
[Titan / Валідація](../../titan/validation/overview.md)):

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

Зіставте їх із полями форми:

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

Помилка з'являється під відповідним компонентом `<Field>` точно так само, як
і клієнтські помилки — жодного окремого шляху в UI не потрібно.

## Класифікація повторних спроб {#retry-classification}

Механізм повторних спроб fluent HTTP-інтерфейсу (`RetryOptions`, через
`.retry({ ... })`) постачається зі стандартною функцією `shouldRetry`, яка класифікує
збої за тим, чи запит гарантовано не досяг сервера, чи стався *неоднозначний*
збій, за якого запит міг бути оброблений. Неоднозначні збої повторюються
**лише тоді, коли ви позначаєте виклик як `idempotent: true`**, тому мутація
ніколи не виконується повторно непомітно:

| Збій | Повторюється за замовчуванням? | Чому |
| ------- | :-----------------: | --- |
| Відхилення з'єднання / DNS / недосяжність | ✓ | Запит гарантовано не досяг сервера |
| `429 TOO_MANY_REQUESTS` | лише якщо `idempotent` | Обробник або хук після виклику може повернути `429` уже після фіксації запису; враховує `Retry-After` (`retryDelayFloorMs`) |
| Скидання з'єднання / таймаут | лише якщо `idempotent` | Неоднозначно — запит міг бути оброблений |
| `5xx` (сервер) / `408` | лише якщо `idempotent` | Неоднозначно |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | лише якщо `idempotent` | Неоднозначно |
| Інші `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Детермінована клієнтська помилка — результат не зміниться |
| `TypeError` / `ReferenceError` | ✗ | Помилка програмування |
| `401 UNAUTHORIZED` | особливий випадок | Middleware помилок автентифікації оновлює токен і повторює виклик один раз (окремо від retry) |

Транспортний `responseStatus` (за наявності) має пріоритет над декодованими кодами
помилок під час класифікації повторних спроб, а будь-яка затримка `Retry-After`, що
перевищує `maxDelay` або `2_147_483_647` мс, негайно відхиляється замість нескінченного очікування.

Власна функція `shouldRetry` повністю перевизначає це правило — рішення ухвалюєте
ви (сигнатура `(error, attempt) => boolean | Promise<boolean>`):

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

## Інтеграція автоматичного вимикача {#circuit-breaker-integration}

Автоматичний вимикач (circuit breaker) **не є** middleware — він працює в
`RetryManager` (fluent HTTP-інтерфейс), налаштованому за допомогою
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
await users.retry({ attempts: 3 }).findById(id);
```

Стан вимикача перевіряється **до початку `execute()`** (повторні спроби в процесі
виконання перевіряють `circuitRevision`, щоб виявити, чи інший виклик не розімкнув
вимикач): поки він розімкнений, виклики швидко завершуються з відмовою —
`RetryManager` викидає `TitanError` із
`code: ErrorCode.SERVICE_UNAVAILABLE` (повідомлення `"Circuit breaker
is open"`), навіть не намагаючись виконати запит. Після завершення `cooldownTime`
вимикач переходить у стан `half-open` і замикається після
`successThreshold` послідовних успішних пробних запитів (за замовчуванням `3`).
Класу `CircuitOpenError` не існує — перевіряйте за кодом.

## Патерни інтерфейсу для помилок {#error-ui-patterns}

### Вбудовані помилки форм (мутації) {#inline-form-errors-mutations}

`FormAlert` приймає повідомлення як **children** — пропсу
`error` немає. Ця відмінність важливіша, ніж здається: компонент
рендериться з порожніми дочірніми елементами замість розмонтування (тому
умовний слот не спричиняє зсуву макета), і він оголошує себе за допомогою
`role="alert"`, `aria-live="assertive"` та `aria-atomic="true"`.
Тому передавання об'єкта помилки в неіснуючий пропс створює
сповіщення, яке екранний диктор озвучує як порожнє — тиша там, де має бути
повідомлення про збій.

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

### Помилка рівня сторінки (збій запиту) {#page-level-error-query-failure}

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

### Сповіщення toast (фоновий збій) {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof Error ? error.message : 'unknown'}`);
  },
});
```

Використовуйте toast-сповіщення для **фонових подій** (не вдалося автозбереження,
помилка вебхука); картки рівня сторінки — для основного вмісту; вбудовані
попередження — для надсилання форм.

## Запобіжники помилок (Error boundaries) {#error-boundaries}

Для синхронних помилок рендерингу (рідкісних при правильному завантаженні даних):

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

Запобіжник перехоплює лише помилки **під час рендерингу** — асинхронні збої
проходять через стандартний потік `error` у `useQuery`.

## Глобальна обробка помилок {#global-error-handling}

`NetronClient` та `HttpClient` не надають слухача `.on('error', ...)`
(а `WebSocketClient` / `NetronReactClient` генерують `'error'` лише для помилок
сокет-з'єднання без контексту RPC). Щоб глобально відстежувати збої RPC для всіх
викликів, зареєструйте обробник `MiddlewareStage.ERROR` (або
`createAuthErrorMiddleware` для обробки 401/403/429):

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

Використовуйте помірно — більшість помилок варто обробляти в місці виклику,
де доступний багатший контекст.

## Надсилання звітів до Sentry {#reporting-to-sentry}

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

Відфільтровуйте шум — не надсилайте `NOT_FOUND` чи `UNAUTHORIZED`,
це не програмні помилки.

## Антипатерни {#anti-patterns}

- **Загальне перехоплення `Error` без перевірки статусу чи коду.** Використовуйте `errorStatus(e)` (або перевіряйте `e instanceof TitanError` на бінарних/peer-транспортах та `(e as HttpRefusalError).status` на `HttpClient`), щоб коректно маршрутизувати 401/403/404/422/503.
- **Зведення будь-якої помилки до «Щось пішло не так».** Користувачі не отримують
  корисної інформації; перевіряйте `code` і маршрутизуйте відповідно.
- **Повторні спроби при `4xx`.** Це не допоможе й лише вичерпає терпіння
  користувача.
- **Логування повних деталей `TitanError` на клієнті.** Деталі із сервера
  можуть бути конфіденційними; логуйте лише `code` + `message`.
- **Викидання власних класів помилок без їхньої реєстрації.**
  Мережевий формат зберігає лише ті класи, про які знає отримувач;
  для специфічних помилок застосунку розширюйте `TitanError` і переконайтеся, що
  обидві сторони імпортують те саме визначення.
- **Відсутність UI для помилок у `useQuery`.** Користувачі бачитимуть нескінченний
  спінер при збої бекенда; завжди обробляйте `isError`.

## Найкращі практики {#best-practices}

- **Розгалужуйтесь за `code`, а не за `message`.** Повідомлення призначені
  для людей; коди є стабільними.
- **Показуйте помилки полів біля відповідних полів**; помилки рівня форми —
  над формою; тимчасові або фонові помилки — у toast-сповіщеннях.
- **Підключіть `sentryMiddleware` один раз** для глобального звітування;
  інтерфейсом нехай керують місця виклику.
- **Поєднуйте повторні спроби з автоматичним вимикачем.** Налаштовуйте
  `RetryManager` із `circuitBreaker`, щоб повторні спроби не підсилювали
  навантаження збоями на несправний бекенд.
- **Позначайте ідемпотентні виклики як `idempotent: true`.** Стандартний
  fluent-механізм повторних спроб повторює неоднозначні збої (`429`, `5xx`, `408`,
  скидання з'єднання, таймаут) лише для ідемпотентних викликів — мутації залишаються в безпеці.
- **Дотримуйтесь `Retry-After`** для `TOO_MANY_REQUESTS` — fluent
  `RetryManager` зчитує його автоматично; якщо пишете власний цикл повторних
  спроб, робіть це вручну.

## Див. також {#see-also}

- [Titan / Каталог помилок](../../titan/modules/errors-catalog.mdx) — повний довідник серверних помилок
- [Браузерний клієнт / Fluent HTTP-інтерфейс](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — fluent повторні спроби та автоматичний вимикач
- [Middleware / Що не є middleware](./middleware.md#not-middleware) — чому retry/кеш/автоматичний вимикач не є middleware
- [Автентифікація / Обробка 401](./auth.md#auto-refresh-flow)

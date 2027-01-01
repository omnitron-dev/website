---
sidebar_position: 9
id: "uk/frontend/netron/errors"
slug: "/uk/docs/frontend/netron/errors"
title: "Обробка помилок"
description: "Типізовані помилки при передаванні мережею, класифікація повторних спроб, патерни відновлення."
locale: "uk"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7b51dcb9d11dec28"
---

# Обробка помилок {#error-handling}

Формати віддалених помилок відрізняються між стандартним браузерним `HttpClient` та бінарними/піринговими транспортами:

- **Стандартний `HttpClient`** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })`, HTTP `MultiBackendClient`) викидає звичайний `Error`, що відповідає інтерфейсу `HttpRefusalError` (`{ status?, code?, details?, retryAfterMs? }`, експортується **лише як тип**, не як клас часу виконання) у разі відхилення сервером, із рядковим полем `code` (рядок HTTP-статусу, наприклад `'404'`, або бізнес-код `details.errorCode`). Таймаути та збої `fetch` викидають звичайний `Error` з `code: 'TIMEOUT'` або `code: 'NETWORK_ERROR'`.
- **Бінарний `WebSocketClient`** та нижньорівневі **`HttpRemotePeer` / `HttpConnection`** відновлюють екземпляри `TitanError` (які містять числовий `ErrorCode`) і генерують `NetworkError` / `TimeoutError`.

Виконуйте розгалуження за HTTP-статусом (`errorStatus(e)` з `@omnitron-dev/netron-browser/middleware`) або перевіряйте `code`, замість того щоб покладатися на `instanceof TitanError` у HTTP-клієнтах.

## TitanError та `errorStatus` {#titanerror}

`TitanError` та `ErrorCode` імпортуються з підшляху `/errors`, а не
з кореня пакета. Корінь експортує помилки транспортного рівня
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

Повний перелік `ErrorCode` відображає коди стану HTTP — дивіться
[Titan / Каталог помилок](../../titan/modules/errors-catalog.mdx)
для отримання повної довідки.

## Контракт HTTP-помилок {#http-error-contract}

HTTP-клієнти Node та браузера спільно використовують декодер у `netron-protocol`
(`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). Шляхи пірів,
з'єднань та підказок на рівні окремого запиту зберігають числові коди, рядки з десятковими кодами
та спільні символьні коди, такі як `FORBIDDEN`. Символи, специфічні для застосунку, залишаються
в `details.errorCode`; їхня числова категорія визначається за HTTP-статусом.
`TitanError.responseStatus` фіксує фактичний транспортний HTTP-статус окремо
від зіставленого `httpStatus` (він виключається з мережевих конвертів RPC, щоб код
обмеження частоти запитів усередині корисного навантаження HTTP 503 не міг видавати себе за відмову 429
до початку виконання). Для відповідей HTTP `429` та `503` функція `decodeHttpError` розбирає
`Retry-After` за допомогою `parseRetryAfterMs` і об'єднує довший інтервал у
`details.retryAfter`; `retryDelayFloorMs(error)` обчислює загальну мінімальну затримку в мілісекундах
(повертаючи `Infinity` для некоректних або від'ємних значень, щоб код повторної спроби ніколи
не планував миттєвий таймер), а `TitanError.getRetryStrategy()` відхиляє затримки,
що перевищують `2_147_483_647` мс. `HttpClient` також експортує TypeScript-інтерфейс `HttpRefusalError` (з
`@omnitron-dev/netron-browser` та `/client`), що описує звичайні відмови `Error`,
включаючи некорельовані відмови шлюзу HTTP `429`/`503`
(`{ success: false, error }` без `id`/`data`/`result`) із необов'язковим полем
`retryAfterMs`, водночас суворо відхиляючи змішані RPC-конверти з помилкою
`InvalidResponseError`.
Некоректні коди відкочуються до категорії збою, і ніколи не дають `NaN` або статус успіху.
`X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` та `X-Span-Id` залишаються доступними в
помилці для діагностики, зокрема при збоях автентифікації та обмеження частоти запитів.

Відмова в доступі залишається 403; недоступність центру авторизації залишається 503. Це розрізнення
визначає як повідомлення, що показується оператору, так і рішення, яке може ухвалити агент.
Не повторюйте відхилену мутацію і не інтерпретуйте таймаут як доказ скасування.
Кінцевий термін запиту включає читання тіла відповіді, а не лише отримання її заголовків;
один запит із вичерпаним часом очікування не скасовує інший запит на тому самому з'єднанні.

## Помилки транспортного рівня {#transport-level-errors}

Помилки, які не походять із серверної системи `TitanError`:

| Клас | Коли виникає | Чи можна відновити? |
| ----- | ---- | :----------: |
| `NetworkError` | Збій DNS, відмова в з'єднанні, браузер офлайн | ✓ (часто) |
| `TimeoutError` | Запит перевищив `timeout` | ⚠ (іноді) |
| `ConnectionError` | Не вдалося оновити WS-з'єднання; недійсний HTTP-сертифікат | ✗ |
| `TransportError` | Загальний збій транспортного рівня | ⚠ |

Вони експортуються з кореня пакета разом з іншими
класами помилок Netron (`NetronError`, `ProtocolError`,
`ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`,
`SerializationError`).

> Класу `CircuitOpenError` **не існує**. Коли автоматичний вимикач (circuit breaker)
> текучого (fluent) HTTP-інтерфейсу відкритий, він викидає `TitanError`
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

## Серверні помилки валідації {#server-side-validation-errors}

Коли сервіс, обгорнутий у `ValidationMiddleware`, відхиляє запит із `ValidationError`
(`422`), помилка містить деталі на рівні полів у `details.errors` (зверніть увагу, що
вбудована валідація вхідних даних Netron `@Contract` без `ValidationMiddleware`
повертає `400 INVALID_ARGUMENT` із мінімальним повідомленням — дивіться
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

Помилка з'являється під відповідним `<Field>` точно так само, як
клієнтські помилки — жодного спеціального шляху в інтерфейсі користувача не потрібно.

## Класифікація повторних спроб {#retry-classification}

Механізм повторних спроб текучого HTTP-інтерфейсу (`RetryOptions`, через
`.retry({ ... })`) постачається зі стандартною функцією `shouldRetry`, яка класифікує
збої за тим, чи гарантовано запит не досяг
сервера, чи це *неоднозначний* збій, за якого запит міг бути
оброблений. Неоднозначні збої повторюються **лише тоді, коли ви позначаєте
виклик як `idempotent: true`**, тому мутація ніколи не виконується повторно
непомітно для вас:

| Збій | Повторюється за замовчуванням? | Чому |
| ------- | :-----------------: | --- |
| Відмова в з'єднанні / DNS / недоступність | ✓ | Запит гарантовано не досяг сервера |
| `429 TOO_MANY_REQUESTS` | лише якщо `idempotent` | Обробник або хук після виклику може повернути `429` після фіксації запису; враховує `Retry-After` (`retryDelayFloorMs`) |
| Скидання з'єднання / таймаут | лише якщо `idempotent` | Неоднозначно — міг бути оброблений |
| `5xx` (сервер) / `408` | лише якщо `idempotent` | Неоднозначно |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | лише якщо `idempotent` | Неоднозначно |
| Інші `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Детермінована клієнтська помилка — результат не зміниться |
| `TypeError` / `ReferenceError` | ✗ | Помилка програмування |
| `401 UNAUTHORIZED` | особливо | Middleware помилок автентифікації оновлює токен і викликає запит повторно один раз (окремо від повторних спроб) |

Транспортний `responseStatus` (за наявності) має пріоритет над декодованими кодами
помилок під час класифікації повторних спроб, а будь-яка затримка `Retry-After`, що перевищує `maxDelay`
або `2_147_483_647` мс, призводить до негайного відхилення замість нескінченного очікування.

Власна функція `shouldRetry` повністю перевизначає цю перевірку — рішення приймаєте
лише ви (сигнатура `(error, attempt) => boolean | Promise<boolean>`):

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

## Інтеграція автоматичного вимикача {#circuit-breaker-integration}

Автоматичний вимикач (circuit breaker) — це **не** middleware; він працює в межах
`RetryManager` (текучий HTTP-інтерфейс), налаштованого за допомогою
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

Стан вимикача перевіряється **перед кожною спробою**: поки він відкритий,
виклики завершуються швидким збоєм — `RetryManager` викидає `TitanError` із
`code: ErrorCode.SERVICE_UNAVAILABLE` (повідомлення `"Circuit breaker
is open"`), навіть не намагаючись виконати запит. Після `cooldownTime`
виконується одна пробна спроба; успіх закриває вимикач. Класу
`CircuitOpenError` не існує — перевіряйте саме код помилки.

## Патерни інтерфейсу для помилок {#error-ui-patterns}

### Вбудовані помилки форм (мутації) {#inline-form-errors-mutations}

`FormAlert` приймає повідомлення як **children** — пропса
`error` не існує. Це розрізнення важливіше, ніж може здатися:
компонент рендериться з порожніми children замість розмонтування (тому
умовний слот не спричиняє зсуву макета), і він оголошує
себе з атрибутами `role="alert"`, `aria-live="assertive"` та
`aria-atomic="true"`. Відповідно, передавання об'єкта помилки в неіснуючий пропс
призведе до сповіщення, яке програма зчитування з екрана
оголосить як порожнє — тиша там, де мало бути повідомлення про збій.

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

### Спливне сповіщення (фоновий збій) {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof Error ? error.message : 'unknown'}`);
  },
});
```

Спливні сповіщення (toast) — для **фонових подій** (не вдалося автозбереження, помилка
вебхука); картки рівня сторінки — для основного вмісту; вбудовані сповіщення —
для надсилання форм.

## Межі помилок (Error boundaries) {#error-boundaries}

Для синхронних помилок рендерингу (рідкісних за належного отримання даних):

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

Межа помилок перехоплює лише помилки **часу рендерингу** — асинхронні збої
проходять через стандартний потік `error` у `useQuery`.

## Глобальна обробка помилок {#global-error-handling}

`NetronClient` та `HttpClient` не надають слухача `.on('error', ...)`
(а `WebSocketClient` / `NetronReactClient` генерують `'error'` лише для помилок
сокет-з'єднання без контексту RPC). Щоб глобально відстежувати збої RPC в
усіх викликах, зареєструйте обробник `MiddlewareStage.ERROR` (або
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

Використовуйте це помірно — більшість помилок слід обробляти в місці виклику,
де контекст повніший.

## Надсилання звітів у Sentry {#reporting-to-sentry}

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

Відфільтровуйте шум — не надсилайте `NOT_FOUND` або `UNAUTHORIZED`,
це не баги.

## Антипатерни {#anti-patterns}

- **Загальне перехоплення `Error` без перевірки статусу/коду.** Використовуйте `errorStatus(e)` (або перевіряйте `e instanceof TitanError` на бінарних/пірингових транспортах і `(e as HttpRefusalError).status` на `HttpClient`), щоб точно маршрутизувати 401/403/404/422/503.
- **Зведення кожної помилки до «Щось пішло не так».** Користувачі не отримують
  жодної корисної інформації для дій; перевіряйте `code` і маршрутизуйте відповідно.
- **Повторні спроби при `4xx`.** Це не допоможе і лише остаточно виведе
  користувача з терпіння.
- **Логування повних деталей `TitanError` на клієнті.** Серверні
  деталі можуть бути конфіденційними; логуйте `code` + `message`.
- **Викидання власних класів помилок без їхньої реєстрації.**
  Мережевий формат зберігає лише ті класи, про які знає отримувач;
  для помилок рівня застосунку успадковуйте `TitanError` і переконайтеся, що обидві
  сторони імпортують те саме визначення.
- **Відсутність UI для помилок у `useQuery`.** Користувачі бачитимуть нескінченний індикатор завантаження
  при збої бекенда; завжди обробляйте `isError`.

## Найкращі практики {#best-practices}

- **Розгалужуйтеся за `code`, а не за `message`.** Повідомлення призначені
  для читання людиною; коди стабільні.
- **Показуйте помилки полів поруч із полями**; помилки рівня форми —
  над формою; тимчасові/фонові помилки — у спливних сповіщеннях.
- **Підключіть `sentryMiddleware` один раз** для глобального звітування; нехай
  місця виклику самостійно керують інтерфейсом.
- **Поєднуйте повторні спроби з автоматичним вимикачем.** Налаштуйте
  `RetryManager` із `circuitBreaker`, щоб повторні спроби не посилювали
  навантаження через збої на хворий бекенд.
- **Позначайте ідемпотентні виклики як `idempotent: true`.** Стандартний
  механізм повторних спроб повторює неоднозначні збої (`429`, `5xx`, `408`,
  скидання, таймаут) лише для ідемпотентних викликів — мутації залишаються захищеними.
- **Враховуйте `Retry-After`** при `TOO_MANY_REQUESTS` — текучий
  `RetryManager` зчитує його автоматично; робіть це вручну, якщо
  пишете власний цикл повторних спроб.

## Дивіться також {#see-also}

- [Titan / Каталог помилок](../../titan/modules/errors-catalog.mdx) — повна довідка серверних помилок
- [Браузерний клієнт / Текучий HTTP-інтерфейс](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — текучі повторні спроби та автоматичний вимикач
- [Middleware / Не middleware](./middleware.md#not-middleware) — чому повторні спроби, кеш та автоматичний вимикач не є middleware
- [Автентифікація / Обробка 401](./auth.md#auto-refresh-flow)

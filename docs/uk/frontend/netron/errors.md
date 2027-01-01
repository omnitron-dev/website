---
sidebar_position: 9
id: "uk/frontend/netron/errors"
slug: "/uk/docs/frontend/netron/errors"
title: "Обробка помилок"
description: "Типізовані помилки через мережу, класифікація повторних спроб, патерни відновлення."
locale: "uk"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7a62a57e6b259680"
---

# Обробка помилок {#error-handling}

Для віддалених збоїв використовується `TitanError` і стабільний числовий `code`. Бінарний RPC може
відновити зареєстрований конструктор; HTTP-клієнти не гарантують збереження початкового
серверного підкласу. Розгалужуйте логіку за `code`, а не за назвою конструктора чи повідомленням.

## TitanError {#titanerror}

`TitanError` і `ErrorCode` експортуються з підшляху `/errors`, а не
з кореня пакета. Корінь експортує помилки транспортного рівня
(`NetronError`, `ConnectionError`, `TimeoutError`, …) — ті, що
генерує сам клієнт, — тоді як `/errors` містить те, що надіслав
сервер, включно з `ErrorCode`, фабрикою `Errors` та
`toTitanError`.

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

Повний перелік `ErrorCode` відповідає кодам стану HTTP — дивіться
[Titan / Каталог помилок](../../titan/modules/errors-catalog.mdx)
для повного довідника.

## Контракт HTTP-помилок {#http-error-contract}

HTTP-клієнти для Node і браузера спільно використовують декодер у `netron-protocol`
(`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). Шляхи вузлів (peer),
з'єднань і підказок на рівні окремого запиту зберігають числові коди, рядки з десятковими кодами
та спільні символьні коди, такі як `FORBIDDEN`. Символи рівня застосунку залишаються
в `details.errorCode`; їхня числова категорія визначається за HTTP-статусом.
`TitanError.responseStatus` фіксує фактичний HTTP-статус транспорту окремо
від зіставленого `httpStatus` (він не включається в мережеві конверти RPC, щоб код
обмеження частоти запитів усередині корисного навантаження HTTP 503 не міг видавати себе за попередню відмову
429 перед виконанням). Для відповідей HTTP `429` і `503` `decodeHttpError` розбирає
`Retry-After` за допомогою `parseRetryAfterMs` і записує довший інтервал у
`details.retryAfter`; `retryDelayFloorMs(error)` обчислює сумарну мінімальну затримку в мілісекундах
(повертаючи `Infinity` для некоректних або від'ємних значень, щоб клієнти з повторними спробами ніколи
не планували негайний таймер), а `TitanError.getRetryStrategy()` відхиляє затримки,
що перевищують `2_147_483_647` мс. `HttpClient` також експортує `HttpRefusalError` (з
`@omnitron-dev/netron-browser` і `/client`), яка приймає нескорельовані відмови шлюзу HTTP
`429`/`503` (`{ success: false, error }` без
`id`/`data`/`result`) із необов'язковим `retryAfterMs`, суворо відхиляючи
змішані конверти RPC за допомогою `InvalidResponseError`.
Некоректні коди переходять до категорії збоїв і ніколи не дають `NaN` або статус успіху.
`X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` та `X-Span-Id` залишаються доступними в
об'єкті помилки для діагностики, включно зі збоями автентифікації та обмеження частоти запитів.

Відмова через брак прав залишається 403; недоступність сервісу авторизації залишається 503. Це розрізнення
визначає як повідомлення, показане оператору, так і рішення, яке може ухвалити агент.
Не повторюйте відхилену мутацію і не трактуйте тайм-аут як доказ скасування.
Дедлайн запиту включає читання тіла відповіді, а не лише отримання заголовків;
один прострочений запит не скасовує інший запит на тому самому з'єднанні.

## Помилки транспортного рівня {#transport-level-errors}

Помилки, що походять не із серверної системи `TitanError`:

| Клас | Коли виникає | Чи можна відновитися? |
| ----- | ---- | :----------: |
| `NetworkError` | Збій DNS, відхилене з'єднання, браузер офлайн | ✓ (часто) |
| `TimeoutError` | Запит перевищив `timeout` | ⚠ (іноді) |
| `ConnectionError` | Помилка оновлення до WS; недійсний HTTP-сертифікат | ✗ |
| `TransportError` | Загальний збій транспортного рівня | ⚠ |

Вони експортуються з кореня пакета разом з іншими
класами помилок Netron (`NetronError`, `ProtocolError`,
`ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`,
`SerializationError`).

> Класу `CircuitOpenError` **не існує**. Коли circuit breaker
> текучого HTTP-інтерфейсу відкритий, він викидає `TitanError`
> із `code: ErrorCode.SERVICE_UNAVAILABLE` (повідомлення
> `"Circuit breaker is open"`) — перевіряйте код, а не клас.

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

## Помилки в `useQuery` / `useMutation` {#errors-in-usequery--usemutation}

Помилки потрапляють до `error`:

```tsx
const { data, error, isError } = users.getUser.useQuery([id]);

if (isError) {
  if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

Для мутацій:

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

## Серверні помилки валідації {#server-side-validation-errors}

Коли серверний `@Validate({ input: schema })` відхиляє дані, помилка
містить деталі на рівні полів:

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
  if (e instanceof TitanError && e.code === ErrorCode.VALIDATION_ERROR) {
    for (const err of e.details?.errors ?? []) {
      form.setError(err.path as any, { type: 'server', message: err.message });
    }
    return;
  }
  form.setError('root', { message: 'Something went wrong' });
}
```

Помилка з'являється під відповідним `<Field>` точно так само, як
клієнтські помилки — жодного окремого шляху в UI не потрібно.

## Класифікація повторних спроб {#retry-classification}

Механізм повторних спроб текучого HTTP-інтерфейсу (`RetryOptions`, через
`.retry({ ... })`) містить типову функцію `shouldRetry`, яка класифікує
збої за тим, чи запит гарантовано не дійшов до
сервера, чи це *неоднозначний* збій, за якого він міг бути
оброблений. Неоднозначні збої повторюються **лише тоді, коли ви позначаєте
виклик як `idempotent: true`**, тому мутація ніколи не виконується повторно
непомітно:

| Збій | Повторюється типово? | Чому |
| ------- | :-----------------: | --- |
| Відхилення з'єднання / DNS / недосяжність | ✓ | Запит гарантовано не дійшов до сервера |
| `429 TOO_MANY_REQUESTS` | лише якщо `idempotent` | Обробник або перехоплювач після виклику може повернути `429` після фіксації запису; враховує `Retry-After` (`retryDelayFloorMs`) |
| Скидання з'єднання / тайм-аут | лише якщо `idempotent` | Неоднозначно — запит міг бути оброблений |
| `5xx` (сервер) / `408` | лише якщо `idempotent` | Неоднозначно |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | лише якщо `idempotent` | Неоднозначно |
| Інші `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Детермінована клієнтська помилка — результат не зміниться |
| `TypeError` / `ReferenceError` | ✗ | Помилка програмування |
| `401 UNAUTHORIZED` | особливо | Проміжне ПЗ автентифікації оновлює токен і повторює виклик один раз (окремо від retry) |

Транспортний `responseStatus` (за наявності) має пріоритет над декодованими кодами помилок
під час класифікації повторних спроб, а будь-яка затримка `Retry-After`, що перевищує `maxDelay`
або `2_147_483_647` мс, відхиляється негайно замість нескінченного очікування.

Власна функція `shouldRetry` повністю перевизначає цю перевірку — рішення
ухвалюєте ви (сигнатура `(error, attempt) => boolean | Promise<boolean>`):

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

## Інтеграція circuit breaker {#circuit-breaker-integration}

Circuit breaker **не** є проміжним ПЗ — він розміщується в
`RetryManager` (текучий HTTP-інтерфейс), налаштованому за допомогою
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

Стан перемикача перевіряється **перед кожною спробою**: поки він відкритий,
виклики завершуються збою негайно — `RetryManager` викидає `TitanError` із
`code: ErrorCode.SERVICE_UNAVAILABLE` (повідомлення `"Circuit breaker
is open"`) без спроби виконати запит. Після завершення `cooldownTime`
виконується один пробний запит; успіх закриває перемикач. Класу
`CircuitOpenError` не існує — перевіряйте за кодом.

## Патерни UI для помилок {#error-ui-patterns}

### Вбудовані помилки форми (мутації) {#inline-form-errors-mutations}

`FormAlert` приймає повідомлення як **children** — пропа
`error` не існує. Це розрізнення важливіше, ніж здається:
компонент рендериться з порожнім вмістом замість розмонтування (щоб
умовний слот не спричиняв зсуву макета), і оголошує
себе через `role="alert"`, `aria-live="assertive"` та
`aria-atomic="true"`. Відповідно, передача об'єкта помилки в проп, якого
не існує, створює сповіщення, яке екранний зчитувач
оголошує як порожнє — тишу там, де має бути повідомлення про збій.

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

### Спливне сповіщення Toast (фоновий збій) {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof TitanError ? error.message : 'unknown'}`);
  },
});
```

Спливні сповіщення — для **фонових подій** (не вдалося автозбереження, помилка
вебхука); картки рівня сторінки — для основного вмісту; вбудовані сповіщення —
для надсилання форм.

## Межі помилок (Error boundaries) {#error-boundaries}

Для синхронних помилок рендерингу (рідкісних за правильного отримання даних):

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

Межа помилок перехоплює лише помилки **під час рендерингу** — асинхронні збої
проходять через стандартний потік `error` у `useQuery`.

## Глобальна обробка помилок {#global-error-handling}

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

Використовуйте помірно — більшість помилок варто обробляти в місці виклику,
де доступно більше контексту.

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

Фільтруйте шум — не надсилайте звіти про `NOT_FOUND` чи `UNAUTHORIZED`,
це не баги.

## Антипатерни {#anti-patterns}

- **Перехоплення загального `Error`.** Втрачається типізована ідентичність помилки;
  завжди перевіряйте `instanceof TitanError`.
- **Відображення кожної помилки як «Щось пішло не так».** Користувачі не отримують
  корисної інформації для подальших дій; перевіряйте `code` і маршрутизуйте відповідно.
- **Повторні спроби для `4xx`.** Це не допоможе і лише вичерпає терпіння
  користувача.
- **Логування повного об'єкта `details` із `TitanError` на клієнті.** Серверні
  деталі можуть бути чутливими; логуйте `code` + `message`.
- **Викидання власних класів помилок без їх реєстрації.**
  Мережевий формат зберігає лише ті класи, про які знає отримувач;
  для помилок рівня застосунку успадковуйте `TitanError` і переконайтеся, що обидві
  сторони імпортують те саме визначення.
- **Відсутність UI для помилки в `useQuery`.** Користувачі бачать нескінченний спінер
  у разі збою бекенду; завжди обробляйте `isError`.

## Найкращі практики {#best-practices}

- **Розгалужуйтеся за `code`, а не за `message`.** Повідомлення призначені
  для людей; коди — стабільні.
- **Показуйте помилки полів біля відповідних полів**; помилки рівня
  форми — над формою; тимчасові/фонові помилки — у спливних сповіщеннях.
- **Підключіть `sentryMiddleware` один раз** для глобального звітування; дайте
  місцям виклику самостійно керувати UI.
- **Поєднуйте повторні спроби з circuit breaker.** Налаштуйте
  `RetryManager` із `circuitBreaker`, щоб повторні спроби не посилювали
  навантаження збоїв на проблемний бекенд.
- **Позначайте ідемпотентні виклики як `idempotent: true`.** Типовий
  механізм повторних спроб повторює неоднозначні збої (`429`, `5xx`, `408`,
  скидання з'єднання, тайм-аут) лише для ідемпотентних викликів — мутації залишаються захищеними.
- **Дотримуйтеся `Retry-After`** при `TOO_MANY_REQUESTS` — текучий
  `RetryManager` зчитує його автоматично; робіть це вручну, якщо
  пишете власний цикл повторних спроб.

## Дивіться також {#see-also}

- [Titan / Каталог помилок](../../titan/modules/errors-catalog.mdx) — повний довідник серверних помилок
- [Браузерний клієнт / Текучий HTTP-інтерфейс](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — текучі повторні спроби та circuit breaking
- [Проміжне ПЗ / Не проміжне ПЗ](./middleware.md#not-middleware) — чому retry, кеш і circuit-breaking не є проміжним ПЗ
- [Автентифікація / Обробка 401](./auth.md#auto-refresh-flow)
